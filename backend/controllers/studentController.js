const Student = require("../models/Student");
const Counselor = require("../models/Counselor");
const Admin = require("../models/Admin");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");
const { parsePagination, escapeRegex } = require("../utils/helpers");
const { readExcelRows, requireColumns, cleanupFile } = require("../utils/excelParser");
const { createNotification, notifyAdmins } = require("../utils/notify");

const buildStudentFilter = (query) => {
  const filter = {};
  if (query.department && query.department !== "all") filter.department = query.department;
  if (query.year && query.year !== "all") filter.year = String(query.year);
  if (query.section && query.section !== "all") filter.section = query.section;
  if (query.status && query.status !== "all") filter.status = query.status;
  if (query.counselorId) filter.assignedCounselor = query.counselorId;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ name: rx }, { hallTicketNo: rx }, { email: rx }];
  }
  return filter;
};

const listStudents = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = buildStudentFilter(req.query);

  const [total, rows] = await Promise.all([
    Student.countDocuments(filter),
    Student.find(filter)
      .populate("assignedCounselor", "name employeeId department")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
  ]);

  return sendSuccess(res, {
    message: "Students fetched",
    data: rows.map((s) => s.toSafeObject()),
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

const getStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id).populate(
    "assignedCounselor",
    "name employeeId department email mobile",
  );
  if (!student) throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");
  return sendSuccess(res, { message: "Student fetched", data: student.toSafeObject() });
});

const createStudent = asyncHandler(async (req, res) => {
  const hallTicketNo = req.body.hallTicketNo || req.body.hallTicket;
  const { name, email, mobile, department, year, section, assignedCounselor } = req.body;
  if (!hallTicketNo || !name || !department || !year || !section) {
    throw new AppError("Required student fields are missing", 400, "MISSING_FIELDS");
  }

  const ticket = String(hallTicketNo).trim().toUpperCase();
  const studentEmail = String(email || `${ticket.toLowerCase()}@college.edu`).toLowerCase();
  const exists = await Student.findOne({
    $or: [{ hallTicketNo: ticket }, { email: studentEmail }],
  });
  if (exists) throw new AppError("Hall ticket or email already exists", 409, "DUPLICATE");

  const student = await Student.create({
    hallTicketNo: ticket,
    name,
    email: studentEmail,
    mobile: mobile || "",
    department,
    year: String(year),
    section: String(section).toUpperCase(),
    password: ticket,
    isFirstLogin: false,
    assignedCounselor: assignedCounselor || null,
  });

  await student.populate("assignedCounselor", "name employeeId");
  await notifyAdmins(Admin, {
    title: "New student added",
    message: `${student.name} (${student.hallTicketNo}) was created`,
    type: "system",
    relatedId: student._id,
    href: "/students",
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: "Student created successfully",
    data: student.toSafeObject(),
  });
});

const updateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");

  const updates = {};
  const fields = ["name", "email", "mobile", "department", "year", "section", "status", "assignedCounselor"];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) updates[f] = req.body[f];
  });
  if (req.body.hallTicketNo) updates.hallTicketNo = String(req.body.hallTicketNo).toUpperCase();
  if (req.body.hallTicket) updates.hallTicketNo = String(req.body.hallTicket).toUpperCase();

  const updated = await Student.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true })
    .populate("assignedCounselor", "name employeeId");

  return sendSuccess(res, { message: "Student updated successfully", data: updated.toSafeObject() });
});

const deleteStudent = asyncHandler(async (req, res) => {
  const student = await Student.findByIdAndDelete(req.params.id);
  if (!student) throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");
  return sendSuccess(res, { message: "Student deleted successfully" });
});

const resetPassword = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id).select("+password");
  if (!student) throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");

  student.password = student.hallTicketNo;
  student.isFirstLogin = false;
  await student.save();

  return sendSuccess(res, {
    message: `Password reset to ${student.hallTicketNo}`,
    data: { defaultPassword: student.hallTicketNo },
  });
});

const importStudents = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError("Excel file is required", 400, "FILE_REQUIRED");

  const filePath = req.file.path;
  try {
    const rows = readExcelRows(filePath);
    requireColumns(rows, ["hallTicketNo", "name", "department", "year", "section"]);

    let successful = 0;
    const errors = [];
    const seenTickets = new Set();
    const seenEmails = new Set();

    for (const row of rows) {
      try {
        const hallTicketNo = String(row.hallTicketNo || "").trim().toUpperCase();
        const name = String(row.name || "").trim();
        if (!hallTicketNo || !name) {
          errors.push({ row: row.row, reason: "Hall Ticket No and Name are required" });
          continue;
        }
        if (seenTickets.has(hallTicketNo)) {
          errors.push({ row: row.row, reason: "Duplicate Hall Ticket Number" });
          continue;
        }

        const email =
          String(row.email || "").trim().toLowerCase() ||
          `${hallTicketNo.toLowerCase()}@college.edu`;
        if (seenEmails.has(email)) {
          errors.push({ row: row.row, reason: "Duplicate email" });
          continue;
        }
        const department = String(row.department || "").trim();
        const year = String(row.year || "").trim();
        const section = String(row.section || "").trim().toUpperCase();
        const mobile = String(row.mobile || "").trim();
        if (!department || !year || !section) {
          errors.push({ row: row.row, reason: "Department, Year and Section are required" });
          continue;
        }

        const dup = await Student.findOne({
          $or: [{ hallTicketNo }, { email }],
        });
        if (dup) {
          errors.push({
            row: row.row,
            reason: dup.hallTicketNo === hallTicketNo ? "Duplicate Hall Ticket Number" : "Duplicate email",
          });
          continue;
        }
        seenTickets.add(hallTicketNo);
        seenEmails.add(email);

        await Student.create({
          hallTicketNo,
          name,
          email,
          mobile,
          department,
          year,
          section,
          password: hallTicketNo,
          isFirstLogin: false,
        });
        successful += 1;
      } catch (e) {
        errors.push({ row: row.row, reason: e.message || "Failed to import row" });
      }
    }

    await notifyAdmins(Admin, {
      title: "Students imported",
      message: `${successful} students imported from Excel`,
      type: "system",
      href: "/students",
    });

    return sendSuccess(res, {
      message: "Student import completed",
      data: {
        totalRows: rows.length,
        successful,
        failed: errors.length,
        errors,
      },
    });
  } finally {
    cleanupFile(filePath);
  }
});

module.exports = {
  listStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
  resetPassword,
  importStudents,
};

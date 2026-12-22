const Student = require("../models/Student");
const Attendance = require("../models/Attendance");
const Admin = require("../models/Admin");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");
const { parsePagination, escapeRegex, startOfDay } = require("../utils/helpers");
const { readExcelRows, requireColumns, cleanupFile } = require("../utils/excelParser");
const { applyAttendanceRules, THRESHOLD } = require("../utils/attendanceRules");
const { createNotification, notifyAdmins } = require("../utils/notify");

const listAttendance = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const studentFilter = {};
  if (req.query.department && req.query.department !== "all") studentFilter.department = req.query.department;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), "i");
    studentFilter.$or = [{ name: rx }, { hallTicketNo: rx }];
  }
  const [total, students] = await Promise.all([
    Student.countDocuments(studentFilter),
    Student.find(studentFilter).populate("assignedCounselor", "name").sort({ attendancePercentage: 1 }).skip(skip).limit(limit),
  ]);
  return sendSuccess(res, {
    message: "Attendance list",
    data: students.map((s) => ({ ...s.toSafeObject(), counselingNeeded: s.attendancePercentage < THRESHOLD() || s.counselingStatus !== "Normal" })),
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 1, threshold: THRESHOLD() },
  });
});
const getAttendance = asyncHandler(async (req, res) => {
  const row = await Attendance.findById(req.params.id).populate("student", "name hallTicketNo");
  if (!row) throw new AppError("Attendance record not found", 404, "NOT_FOUND");
  return sendSuccess(res, { message: "Attendance fetched", data: row });
});
const getStudentAttendance = asyncHandler(async (req, res) => {
  const rows = await Attendance.find({ student: req.params.studentId }).sort({ date: -1 });
  return sendSuccess(res, { message: "Student attendance", data: rows });
});
const createAttendance = asyncHandler(async (req, res) => {
  const { studentId, date, status } = req.body;
  if (!studentId || !date || !status) throw new AppError("studentId, date and status are required", 400, "MISSING_FIELDS");
  if (!["Present", "Absent"].includes(status)) throw new AppError("Status must be Present or Absent", 400, "INVALID_STATUS");
  const student = await Student.findById(studentId);
  if (!student) throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");
  const day = startOfDay(new Date(date));
  const existing = await Attendance.findOne({ student: studentId, date: day });
  if (existing) throw new AppError("Attendance already exists for this date", 409, "DUPLICATE");
  const record = await Attendance.create({ student: studentId, date: day, status, uploadedBy: req.userRole === "admin" ? req.userId : null, source: "manual" });
  await applyAttendanceRules(student);
  return sendSuccess(res, { statusCode: 201, message: "Attendance created", data: record });
});
const importAttendance = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError("Excel file is required", 400, "FILE_REQUIRED");
  const filePath = req.file.path;
  try {
    const rows = readExcelRows(filePath);
    requireColumns(rows, ["hallTicketNo", "status"]);
    let successful = 0; const errors = []; const touched = new Set();
    for (const row of rows) {
      try {
        const hallTicketNo = String(row.hallTicketNo || "").trim().toUpperCase();
        const statusRaw = String(row.status || "").trim();
        const status = statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1).toLowerCase();
        if (!hallTicketNo) { errors.push({ row: row.row, reason: "Hall Ticket missing" }); continue; }
        if (!["Present", "Absent"].includes(status)) { errors.push({ row: row.row, reason: "Status must be Present or Absent" }); continue; }
        const student = await Student.findOne({ hallTicketNo });
        if (!student) { errors.push({ row: row.row, reason: "Student not found" }); continue; }
        let date = row.date ? new Date(row.date) : new Date();
        if (Number.isNaN(date.getTime())) { errors.push({ row: row.row, reason: "Invalid date" }); continue; }
        date = startOfDay(date);
        const existing = await Attendance.findOne({ student: student._id, date });
        if (existing) { existing.status = status; existing.source = "import"; await existing.save(); }
        else await Attendance.create({ student: student._id, date, status, uploadedBy: req.userId, source: "import" });
        touched.add(String(student._id)); successful += 1;
      } catch (e) { errors.push({ row: row.row, reason: e.message || "Import failed" }); }
    }
    for (const id of touched) {
      const student = await Student.findById(id);
      if (student) {
        await applyAttendanceRules(student);
        if (student.counselingStatus !== "Normal" && student.assignedCounselor) {
          await createNotification({ recipient: student.assignedCounselor, role: "counselor", title: "Counseling needed", message: student.name + " flagged", type: "attendance", relatedId: student._id });
        }
      }
    }
    await notifyAdmins(Admin, { title: "Attendance imported", message: successful + " attendance rows processed", type: "attendance", href: "/attendance" });
    return sendSuccess(res, { message: "Attendance import completed", data: { totalRows: rows.length, successful, failed: errors.length, errors } });
  } finally { cleanupFile(filePath); }
});
const attendanceReport = asyncHandler(async (_req, res) => {
  const students = await Student.find({ status: "Active" });
  const totalStudents = students.length;
  const averageAttendance = totalStudents ? Math.round(students.reduce((a, s) => a + s.attendancePercentage, 0) / totalStudents) : 0;
  const deptMap = {};
  students.forEach((s) => { if (!deptMap[s.department]) deptMap[s.department] = { count: 0, sum: 0 }; deptMap[s.department].count += 1; deptMap[s.department].sum += s.attendancePercentage; });
  return sendSuccess(res, { message: "Attendance report", data: {
    totalStudents, averageAttendance,
    studentsBelow75: students.filter((s) => s.attendancePercentage < THRESHOLD()).length,
    presentCount: students.filter((s) => s.todayStatus === "Present").length,
    absentCount: students.filter((s) => s.todayStatus === "Absent").length,
    departmentWise: Object.entries(deptMap).map(([department, v]) => ({ department, averageAttendance: Math.round(v.sum / v.count), students: v.count })),
  }});
});
const absentToday = asyncHandler(async (_req, res) => {
  const rows = await Student.find({ todayStatus: "Absent", status: "Active" }).populate("assignedCounselor", "name employeeId").sort({ name: 1 });
  return sendSuccess(res, { message: "Absent today", data: rows.map((s) => s.toSafeObject()) });
});
module.exports = { listAttendance, getAttendance, getStudentAttendance, createAttendance, importAttendance, attendanceReport, absentToday };

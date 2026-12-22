const Counselor = require("../models/Counselor");
const Student = require("../models/Student");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");
const { parsePagination, escapeRegex } = require("../utils/helpers");

const listCounselors = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 50 });
  const filter = {};
  if (req.query.status && req.query.status !== "all") filter.status = req.query.status;
  if (req.query.department && req.query.department !== "all") filter.department = req.query.department;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), "i");
    filter.$or = [{ name: rx }, { employeeId: rx }, { email: rx }];
  }

  const [total, rows] = await Promise.all([
    Counselor.countDocuments(filter),
    Counselor.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
  ]);

  const data = await Promise.all(
    rows.map(async (c) => {
      const assigned = await Student.countDocuments({ assignedCounselor: c._id });
      return { ...c.toSafeObject(), assigned };
    }),
  );

  return sendSuccess(res, {
    message: "Counselors fetched",
    data,
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

const availableCounselors = asyncHandler(async (_req, res) => {
  const rows = await Counselor.find({ status: "Active" }).sort({ name: 1 });
  const data = rows.map((c) => ({
    id: c._id,
    name: c.name,
    employeeId: c.employeeId,
    empId: c.employeeId,
    department: c.department,
  }));
  return sendSuccess(res, { message: "Available counselors", data });
});

const getCounselor = asyncHandler(async (req, res) => {
  const counselor = await Counselor.findById(req.params.id);
  if (!counselor) throw new AppError("Counselor not found", 404, "COUNSELOR_NOT_FOUND");
  const assigned = await Student.countDocuments({ assignedCounselor: counselor._id });
  const students = await Student.find({ assignedCounselor: counselor._id })
    .select("name hallTicketNo department year section")
    .limit(100);

  return sendSuccess(res, {
    message: "Counselor fetched",
    data: {
      ...counselor.toSafeObject(),
      assigned,
      students: students.map((s) => s.toSafeObject()),
    },
  });
});

const createCounselor = asyncHandler(async (req, res) => {
  const employeeId = req.body.employeeId || req.body.empId;
  const { name, email, mobile, department, designation, status } = req.body;
  if (!employeeId || !name || !department) {
    throw new AppError("Employee ID, name, email and department are required", 400, "MISSING_FIELDS");
  }

  const emp = String(employeeId).trim().toUpperCase();
  const counselorEmail = String(email || `${emp.toLowerCase()}@college.edu`).toLowerCase();
  const exists = await Counselor.findOne({
    $or: [{ employeeId: emp }, { email: counselorEmail }],
  });
  if (exists) throw new AppError("Employee ID or email already exists", 409, "DUPLICATE");

  const counselor = await Counselor.create({
    employeeId: emp,
    name,
    email: counselorEmail,
    mobile: mobile || "",
    department,
    designation: designation || "Counselor",
    password: emp,
    isFirstLogin: false,
    status: status || "Active",
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: "Counselor created successfully",
    data: { ...counselor.toSafeObject(), assigned: 0 },
  });
});

const updateCounselor = asyncHandler(async (req, res) => {
  const counselor = await Counselor.findById(req.params.id);
  if (!counselor) throw new AppError("Counselor not found", 404, "COUNSELOR_NOT_FOUND");

  ["name", "email", "mobile", "department", "designation", "status"].forEach((f) => {
    if (req.body[f] !== undefined) counselor[f] = req.body[f];
  });
  if (req.body.employeeId || req.body.empId) {
    counselor.employeeId = String(req.body.employeeId || req.body.empId).toUpperCase();
  }

  await counselor.save();
  const assigned = await Student.countDocuments({ assignedCounselor: counselor._id });
  return sendSuccess(res, {
    message: "Counselor updated successfully",
    data: { ...counselor.toSafeObject(), assigned },
  });
});

const deleteCounselor = asyncHandler(async (req, res) => {
  const counselor = await Counselor.findById(req.params.id);
  if (!counselor) throw new AppError("Counselor not found", 404, "COUNSELOR_NOT_FOUND");

  await Student.updateMany(
    { assignedCounselor: counselor._id },
    { $set: { assignedCounselor: null } },
  );
  await Counselor.findByIdAndDelete(counselor._id);

  return sendSuccess(res, { message: "Counselor deleted successfully" });
});

const resetPassword = asyncHandler(async (req, res) => {
  const counselor = await Counselor.findById(req.params.id).select("+password");
  if (!counselor) throw new AppError("Counselor not found", 404, "COUNSELOR_NOT_FOUND");

  counselor.password = counselor.employeeId;
  counselor.isFirstLogin = false;
  await counselor.save();

  return sendSuccess(res, {
    message: `Password reset to ${counselor.employeeId}`,
    data: { defaultPassword: counselor.employeeId },
  });
});

module.exports = {
  listCounselors,
  availableCounselors,
  getCounselor,
  createCounselor,
  updateCounselor,
  deleteCounselor,
  resetPassword,
};

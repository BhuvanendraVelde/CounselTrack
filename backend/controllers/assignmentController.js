const Student = require("../models/Student");
const Counselor = require("../models/Counselor");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");
const { createNotification } = require("../utils/notify");
const { parsePagination, escapeRegex } = require("../utils/helpers");

const listAssignments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 50 });
  const filter = {};
  if (req.query.department && req.query.department !== "all") filter.department = req.query.department;
  if (req.query.year && req.query.year !== "all") filter.year = String(req.query.year);
  if (req.query.section && req.query.section !== "all") filter.section = req.query.section;
  if (req.query.unassigned === "true") filter.assignedCounselor = null;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), "i");
    filter.$or = [{ name: rx }, { hallTicketNo: rx }];
  }
  const [total, rows] = await Promise.all([
    Student.countDocuments(filter),
    Student.find(filter).populate("assignedCounselor", "name employeeId department").sort({ department: 1, year: 1, name: 1 }).skip(skip).limit(limit),
  ]);
  return sendSuccess(res, { message: "Assignments fetched", data: rows.map((s) => s.toSafeObject()), meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
});

const assignStudents = asyncHandler(async (req, res) => {
  const { studentIds, counselorId } = req.body;
  if (!Array.isArray(studentIds) || studentIds.length === 0) throw new AppError("studentIds array is required", 400, "MISSING_FIELDS");
  if (!counselorId) throw new AppError("counselorId is required", 400, "MISSING_FIELDS");
  const counselor = await Counselor.findById(counselorId);
  if (!counselor) throw new AppError("Counselor not found", 404, "COUNSELOR_NOT_FOUND");
  if (counselor.status !== "Active") throw new AppError("Counselor is inactive", 400, "COUNSELOR_INACTIVE");
  const found = await Student.find({ _id: { $in: studentIds } }).select("_id");
  if (found.length !== studentIds.length) {
    throw new AppError("One or more students were not found", 404, "STUDENT_NOT_FOUND");
  }
  const result = await Student.updateMany({ _id: { $in: studentIds } }, { $set: { assignedCounselor: counselor._id } });
  await createNotification({ recipient: counselor._id, role: "counselor", title: "New student assignments", message: result.modifiedCount + " students were assigned to you", type: "assignment", href: "/students" });
  const updated = await Student.find({ _id: { $in: studentIds } }).populate("assignedCounselor", "name employeeId");
  return sendSuccess(res, { message: "Assigned " + result.modifiedCount + " students to " + counselor.name, data: updated.map((s) => s.toSafeObject()) });
});

const reassignStudent = asyncHandler(async (req, res) => {
  const { counselorId } = req.body;
  if (!counselorId) throw new AppError("counselorId is required", 400, "MISSING_FIELDS");
  const counselor = await Counselor.findById(counselorId);
  if (!counselor || counselor.status !== "Active") throw new AppError("Active counselor required", 400, "COUNSELOR_INVALID");
  const student = await Student.findById(req.params.studentId);
  if (!student) throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");
  student.assignedCounselor = counselor._id;
  await student.save();
  await student.populate("assignedCounselor", "name employeeId");
  await createNotification({ recipient: counselor._id, role: "counselor", title: "Student reassigned", message: student.name + " was assigned to you", type: "assignment", relatedId: student._id });
  return sendSuccess(res, { message: "Student reassigned successfully", data: student.toSafeObject() });
});

module.exports = { listAssignments, assignStudents, reassignStudent };

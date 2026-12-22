const CounselingSession = require("../models/CounselingSession");
const Appointment = require("../models/Appointment");
const Student = require("../models/Student");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");
const { parsePagination, escapeRegex, formatDate } = require("../utils/helpers");
const { createNotification } = require("../utils/notify");
const mapSession = (s) => ({
  id: s._id, student: s.student && s.student.name ? s.student.name : s.student, studentId: s.student && s.student._id ? s.student._id : s.student,
  counselor: s.counselor && s.counselor.name ? s.counselor.name : s.counselor, counselorId: s.counselor && s.counselor._id ? s.counselor._id : s.counselor,
  appointment: s.appointment, type: s.counselingType, counselingType: s.counselingType, date: formatDate(s.sessionDate), sessionDate: formatDate(s.sessionDate),
  status: s.status, remarks: s.counselorRemarks, discussion: s.discussion, counselorRemarks: s.counselorRemarks, actionPlan: s.actionPlan,
  followUpDate: s.followUpDate ? formatDate(s.followUpDate) : null, createdAt: s.createdAt,
});
const listSessions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.userRole === "counselor") filter.counselor = req.userId;
  if (req.userRole === "student") filter.student = req.userId;
  if (req.query.status && req.query.status !== "all") filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), "i");
    const students = await Student.find({ $or: [{ name: rx }, { hallTicketNo: rx }] }).select("_id");
    filter.$or = [{ counselingType: rx }, { counselorRemarks: rx }, { student: { $in: students.map((s) => s._id) } }];
  }
  const [total, rows] = await Promise.all([
    CounselingSession.countDocuments(filter),
    CounselingSession.find(filter).populate("student", "name hallTicketNo").populate("counselor", "name").sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
  ]);
  return sendSuccess(res, { message: "Counseling sessions fetched", data: rows.map(mapSession), meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
});
const getSession = asyncHandler(async (req, res) => {
  const s = await CounselingSession.findById(req.params.id).populate("student", "name hallTicketNo").populate("counselor", "name");
  if (!s) throw new AppError("Session not found", 404, "NOT_FOUND");
  if (req.userRole === "counselor" && String(s.counselor._id) !== String(req.userId)) throw new AppError("Forbidden", 403, "FORBIDDEN");
  if (req.userRole === "student" && String(s.student._id) !== String(req.userId)) throw new AppError("Forbidden", 403, "FORBIDDEN");
  return sendSuccess(res, { message: "Session fetched", data: mapSession(s) });
});
const createSession = asyncHandler(async (req, res) => {
  const { studentId, appointmentId, counselingType, sessionDate, discussion, counselorRemarks, actionPlan, followUpDate, status } = req.body;
  let student; let counselorId = req.userId; let appointment = null;
  if (appointmentId) {
    appointment = await Appointment.findById(appointmentId);
    if (!appointment) throw new AppError("Appointment not found", 404, "NOT_FOUND");
    if (req.userRole === "counselor" && String(appointment.counselor) !== String(req.userId)) throw new AppError("Forbidden", 403, "FORBIDDEN");
    if (["Rejected", "Cancelled"].includes(appointment.status)) {
      throw new AppError("Appointment cannot be used to start a session", 400, "INVALID_STATUS");
    }
    student = await Student.findById(appointment.student); counselorId = appointment.counselor;
  } else {
    if (!studentId) throw new AppError("studentId is required", 400, "MISSING_FIELDS");
    student = await Student.findById(studentId);
    if (req.userRole === "admin" && req.body.counselorId) counselorId = req.body.counselorId;
  }
  if (!student) throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");
  if (req.userRole === "counselor" && String(student.assignedCounselor) !== String(req.userId)) throw new AppError("Student is not assigned to you", 403, "FORBIDDEN");
  const session = await CounselingSession.create({
    student: student._id, counselor: counselorId, appointment: appointment ? appointment._id : null,
    counselingType: counselingType || (appointment && appointment.counselingType) || "Academic",
    sessionDate: sessionDate ? new Date(sessionDate) : new Date(), discussion: discussion || "", counselorRemarks: counselorRemarks || "",
    actionPlan: actionPlan || "", followUpDate: followUpDate ? new Date(followUpDate) : undefined, status: status || "Ongoing",
  });
  await session.populate("student", "name"); await session.populate("counselor", "name");
  if (session.status === "Completed" && appointment) {
    appointment.status = "Completed";
    await appointment.save();
  }
  return sendSuccess(res, { statusCode: 201, message: "Counseling session created", data: mapSession(session) });
});
const updateSession = asyncHandler(async (req, res) => {
  const s = await CounselingSession.findById(req.params.id);
  if (!s) throw new AppError("Session not found", 404, "NOT_FOUND");
  if (req.userRole === "counselor" && String(s.counselor) !== String(req.userId)) throw new AppError("Forbidden", 403, "FORBIDDEN");
  ["discussion", "counselorRemarks", "actionPlan", "counselingType", "status"].forEach((f) => { if (req.body[f] !== undefined) s[f] = req.body[f]; });
  if (req.body.sessionDate) s.sessionDate = new Date(req.body.sessionDate);
  if (req.body.followUpDate) s.followUpDate = new Date(req.body.followUpDate);
  if (req.body.status === "Completed" || req.body.complete === true) {
    s.status = "Completed";
    if (s.appointment) await Appointment.findByIdAndUpdate(s.appointment, { status: "Completed" });
    await createNotification({ recipient: s.student, role: "student", title: "Counseling session completed", message: "Please share feedback for your recent counseling session", type: "counseling", relatedId: s._id });
  }
  await s.save(); await s.populate("student", "name"); await s.populate("counselor", "name");
  return sendSuccess(res, { message: "Session updated", data: mapSession(s) });
});
module.exports = { listSessions, getSession, createSession, updateSession, mapSession };

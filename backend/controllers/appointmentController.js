const CounselingSession = require("../models/CounselingSession");
const Appointment = require("../models/Appointment");
const Student = require("../models/Student");
const Counselor = require("../models/Counselor");
const Admin = require("../models/Admin");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");
const { parsePagination, escapeRegex, formatDate } = require("../utils/helpers");
const { createNotification, notifyAdmins } = require("../utils/notify");
const mapAppointment = (a) => ({
  id: a._id,
  student: a.student && a.student.name ? a.student.name : a.student,
  studentId: a.student && a.student._id ? a.student._id : a.student,
  counselor: a.counselor && a.counselor.name ? a.counselor.name : "",
  counselorId: a.counselor && a.counselor._id ? a.counselor._id : a.counselor,
  type: a.counselingType, counselingType: a.counselingType, reason: a.reason,
  date: formatDate(a.rescheduleDate || a.requestedDate), time: a.rescheduleTime || a.requestedTime,
  requestedDate: formatDate(a.requestedDate), requestedTime: a.requestedTime, status: a.status, remarks: a.remarks, createdAt: a.createdAt,
});
const listAppointments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.userRole === "counselor") filter.counselor = req.userId;
  if (req.userRole === "student") filter.student = req.userId;
  if (req.query.status && req.query.status !== "all") filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), "i");
    const students = await Student.find({ name: rx }).select("_id");
    filter.$or = [{ counselingType: rx }, { reason: rx }, { student: { $in: students.map((s) => s._id) } }];
  }
  const [total, rows] = await Promise.all([
    Appointment.countDocuments(filter),
    Appointment.find(filter).populate("student", "name hallTicketNo").populate("counselor", "name employeeId").sort({ createdAt: -1 }).skip(skip).limit(limit),
  ]);
  return sendSuccess(res, { message: "Appointments fetched", data: rows.map(mapAppointment), meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
});
const getAppointment = asyncHandler(async (req, res) => {
  const a = await Appointment.findById(req.params.id).populate("student", "name hallTicketNo").populate("counselor", "name employeeId");
  if (!a) throw new AppError("Appointment not found", 404, "NOT_FOUND");
  if (req.userRole === "counselor" && String(a.counselor._id) !== String(req.userId)) throw new AppError("Forbidden", 403, "FORBIDDEN");
  if (req.userRole === "student" && String(a.student._id) !== String(req.userId)) throw new AppError("Forbidden", 403, "FORBIDDEN");
  return sendSuccess(res, { message: "Appointment fetched", data: mapAppointment(a) });
});
const createAppointment = asyncHandler(async (req, res) => {
  const { counselingType, requestedDate, requestedTime, reason, studentId } = req.body;
  if (!counselingType || !requestedDate || !requestedTime) throw new AppError("counselingType, requestedDate and requestedTime are required", 400, "MISSING_FIELDS");
  let student;
  if (req.userRole === "student") student = await Student.findById(req.userId);
  else if (req.userRole === "admin") {
    if (!studentId) throw new AppError("studentId is required for admin-created appointments", 400, "MISSING_FIELDS");
    student = await Student.findById(studentId);
  } else throw new AppError("Counselors cannot create appointments for students", 403, "FORBIDDEN");
  if (!student) throw new AppError("Student not found", 404, "STUDENT_NOT_FOUND");
  if (!student.assignedCounselor) throw new AppError("Student has no assigned counselor", 400, "NO_COUNSELOR");
  const counselor = await Counselor.findById(student.assignedCounselor);
  if (!counselor || counselor.status !== "Active") throw new AppError("Assigned counselor is unavailable", 400, "COUNSELOR_UNAVAILABLE");
  const appointment = await Appointment.create({ student: student._id, counselor: counselor._id, counselingType, reason: reason || "", requestedDate: new Date(requestedDate), requestedTime, status: "Pending" });
  await createNotification({ recipient: counselor._id, role: "counselor", title: "New appointment request", message: student.name + " requested " + counselingType + " counseling", type: "appointment", relatedId: appointment._id, href: "/appointments" });
  await notifyAdmins(Admin, { title: "New appointment", message: student.name + " -> " + counselor.name, type: "appointment", relatedId: appointment._id, href: "/appointments" });
  await appointment.populate("student", "name"); await appointment.populate("counselor", "name");
  return sendSuccess(res, { statusCode: 201, message: "Appointment created successfully", data: mapAppointment(appointment) });
});
const updateAppointment = asyncHandler(async (req, res) => {
  const a = await Appointment.findById(req.params.id);
  if (!a) throw new AppError("Appointment not found", 404, "NOT_FOUND");
  if (req.userRole === "counselor" && String(a.counselor) !== String(req.userId)) throw new AppError("Forbidden", 403, "FORBIDDEN");
  ["counselingType", "reason", "requestedTime", "remarks"].forEach((f) => { if (req.body[f] !== undefined) a[f] = req.body[f]; });
  if (req.body.requestedDate) a.requestedDate = new Date(req.body.requestedDate);
  if (req.body.status) a.status = req.body.status;
  await a.save(); await a.populate("student", "name"); await a.populate("counselor", "name");
  return sendSuccess(res, { message: "Appointment updated", data: mapAppointment(a) });
});
const updateStatus = asyncHandler(async (req, res) => {
  const { status, remarks, rescheduleDate, rescheduleTime } = req.body;
  if (!status) throw new AppError("status is required", 400, "MISSING_FIELDS");
  const allowed = ["Pending", "Approved", "Rejected", "Rescheduled", "Completed", "Cancelled"];
  if (!allowed.includes(status)) throw new AppError("Invalid status", 400, "INVALID_STATUS");
  const a = await Appointment.findById(req.params.id).populate("student", "name").populate("counselor", "name");
  if (!a) throw new AppError("Appointment not found", 404, "NOT_FOUND");
  if (req.userRole === "counselor" && String(a.counselor._id) !== String(req.userId)) throw new AppError("Forbidden", 403, "FORBIDDEN");
  if (req.userRole === "student") throw new AppError("Students cannot change appointment status", 403, "FORBIDDEN");
  if (status === "Rescheduled") {
    if (!rescheduleDate || !rescheduleTime) throw new AppError("rescheduleDate and rescheduleTime are required", 400, "MISSING_FIELDS");
    a.rescheduleDate = new Date(rescheduleDate); a.rescheduleTime = rescheduleTime; a.requestedDate = a.rescheduleDate; a.requestedTime = rescheduleTime;
  }
  a.status = status; if (remarks !== undefined) a.remarks = remarks; await a.save();
  const studentId = a.student && a.student._id ? a.student._id : a.student;
  const counselorId = a.counselor && a.counselor._id ? a.counselor._id : a.counselor;
  const counselorName = a.counselor && a.counselor.name ? a.counselor.name : "your counselor";
  const allowedTypes = ["Academic", "Personal", "Career", "Attendance", "Other"];
  const counselingType = allowedTypes.includes(a.counselingType) ? a.counselingType : "Academic";
  if (status === "Completed") {
    const notes = {
      discussion: req.body.discussion || "",
      counselorRemarks: remarks || req.body.counselorRemarks || "",
      actionPlan: req.body.actionPlan || "",
    };
    const existing = await CounselingSession.findOne({ appointment: a._id });
    if (existing) {
      existing.status = "Completed";
      if (notes.discussion) existing.discussion = notes.discussion;
      if (notes.counselorRemarks) existing.counselorRemarks = notes.counselorRemarks;
      if (notes.actionPlan) existing.actionPlan = notes.actionPlan;
      await existing.save();
    } else {
      await CounselingSession.create({
        student: studentId,
        counselor: counselorId,
        appointment: a._id,
        counselingType,
        sessionDate: new Date(),
        status: "Completed",
        discussion: notes.discussion,
        counselorRemarks: notes.counselorRemarks,
        actionPlan: notes.actionPlan,
      });
    }
    try {
      await createNotification({ recipient: studentId, role: "student", title: "Counseling session completed", message: "A counseling record was added for your session with " + counselorName, type: "counseling", relatedId: a._id });
    } catch (_err) { /* notification should not block the session record */ }
  } else {
    try {
      await createNotification({ recipient: studentId, role: "student", title: "Appointment " + status, message: "Your appointment with " + counselorName + " is now " + status, type: "appointment", relatedId: a._id });
    } catch (_err) { /* ignore */ }
  }
  return sendSuccess(res, { message: "Appointment " + status, data: mapAppointment(a) });
});
const deleteAppointment = asyncHandler(async (req, res) => {
  if (req.userRole !== "admin") throw new AppError("Only admin can delete appointments", 403, "FORBIDDEN");
  const a = await Appointment.findByIdAndDelete(req.params.id);
  if (!a) throw new AppError("Appointment not found", 404, "NOT_FOUND");
  return sendSuccess(res, { message: "Appointment deleted" });
});
module.exports = { listAppointments, getAppointment, createAppointment, updateAppointment, updateStatus, deleteAppointment, mapAppointment };

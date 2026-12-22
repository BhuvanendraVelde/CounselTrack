const Student = require("../models/Student");
const Counselor = require("../models/Counselor");
const Appointment = require("../models/Appointment");
const CounselingSession = require("../models/CounselingSession");
const Feedback = require("../models/Feedback");
const { asyncHandler, sendSuccess } = require("../utils/response");
const { THRESHOLD } = require("../utils/attendanceRules");
const { startOfDay, endOfDay } = require("../utils/helpers");
const counselorDashboard = asyncHandler(async (req, res) => {
  const counselorId = req.userId;
  const todayStart = startOfDay(); const todayEnd = endOfDay();
  const assignedStudents = await Student.find({ assignedCounselor: counselorId, status: "Active" });
  const [todaysAppointments, pendingRequests, completedSessions, activeCases] = await Promise.all([
    Appointment.countDocuments({ counselor: counselorId, requestedDate: { $gte: todayStart, $lte: todayEnd }, status: { $in: ["Pending", "Approved", "Rescheduled"] } }),
    Appointment.countDocuments({ counselor: counselorId, status: "Pending" }),
    CounselingSession.countDocuments({ counselor: counselorId, status: "Completed" }),
    Appointment.countDocuments({ counselor: counselorId, status: { $in: ["Pending", "Approved", "Rescheduled"] } }),
  ]);
  return sendSuccess(res, { message: "Counselor dashboard", data: {
    totalAssignedStudents: assignedStudents.length, todaysAppointments, pendingRequests,
    counselingNeededStudents: assignedStudents.filter((s) => ["Counseling Needed", "Active Case"].includes(s.counselingStatus)).length,
    todaysAbsentStudents: assignedStudents.filter((s) => s.todayStatus === "Absent").length, completedSessions, activeCases,
  }});
});
const counselorStudents = asyncHandler(async (req, res) => {
  const rows = await Student.find({ assignedCounselor: req.userId, status: "Active" })
    .populate("assignedCounselor", "name employeeId")
    .sort({ name: 1 });
  return sendSuccess(res, { message: "Assigned students", data: rows.map((s) => s.toSafeObject()) });
});
const counselingNeeded = asyncHandler(async (req, res) => {
  const rows = await Student.find({ assignedCounselor: req.userId, counselingStatus: { $in: ["Counseling Needed", "Active Case"] } }).sort({ attendancePercentage: 1 });
  return sendSuccess(res, { message: "Counseling needed students", data: rows.map((s) => ({ id: s._id, student: s.name, hallTicketNo: s.hallTicketNo, attendancePercentage: s.attendancePercentage, reason: (s.counselingReasons || []).join(", ") || "Low Attendance", status: s.counselingStatus })) });
});
const absentToday = asyncHandler(async (req, res) => {
  const rows = await Student.find({ assignedCounselor: req.userId, todayStatus: "Absent" }).sort({ name: 1 });
  return sendSuccess(res, { message: "Absent today", data: rows.map((s) => s.toSafeObject()) });
});
const counselorAppointments = asyncHandler(async (req, res) => {
  const { mapAppointment } = require("./appointmentController");
  const filter = { counselor: req.userId };
  if (req.query.status && req.query.status !== "all") filter.status = req.query.status;
  const rows = await Appointment.find(filter).populate("student", "name hallTicketNo").populate("counselor", "name").sort({ createdAt: -1 });
  return sendSuccess(res, { message: "Counselor appointments", data: rows.map(mapAppointment) });
});
module.exports = { counselorDashboard, counselorStudents, counselingNeeded, absentToday, counselorAppointments };

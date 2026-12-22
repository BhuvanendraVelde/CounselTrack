const Student = require("../models/Student");
const Counselor = require("../models/Counselor");
const Appointment = require("../models/Appointment");
const CounselingSession = require("../models/CounselingSession");
const Feedback = require("../models/Feedback");
const { asyncHandler, sendSuccess } = require("../utils/response");
const { startOfWeek, endOfWeek, formatDate } = require("../utils/helpers");
const { THRESHOLD } = require("../utils/attendanceRules");

const getDashboard = asyncHandler(async (_req, res) => {
  const [
    totalStudents,
    totalCounselors,
    pendingAppointments,
    counselingNeeded,
    absentToday,
    completedSessions,
    feedbackAgg,
    activeCases,
  ] = await Promise.all([
    Student.countDocuments({ status: "Active" }),
    Counselor.countDocuments({ status: "Active" }),
    Appointment.countDocuments({ status: "Pending" }),
    Student.countDocuments({ counselingStatus: { $in: ["Counseling Needed", "Active Case"] } }),
    Student.countDocuments({ todayStatus: "Absent" }),
    CounselingSession.countDocuments({ status: "Completed" }),
    Feedback.aggregate([{ $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } }]),
    Appointment.countDocuments({ status: { $in: ["Pending", "Approved", "Rescheduled"] } }),
  ]);

  const averageFeedback = feedbackAgg[0]?.avg
    ? Math.round(feedbackAgg[0].avg * 10) / 10
    : 0;

  const stats = {
    totalStudents,
    totalCounselors,
    pendingAppointments,
    counselingNeeded,
    absentToday,
    completedSessions,
    averageFeedback,
    activeCases,
  };

  return res.status(200).json({
    success: true,
    message: "Dashboard stats",
    ...stats,
    data: stats,
  });
});

const recentAppointments = asyncHandler(async (_req, res) => {
  const rows = await Appointment.find()
    .sort({ createdAt: -1 })
    .limit(5)
    .populate("student", "name hallTicketNo")
    .populate("counselor", "name employeeId");

  const data = rows.map((a) => ({
    id: a._id,
    student: a.student?.name || "—",
    counselor: a.counselor?.name || "—",
    type: a.counselingType,
    counselingType: a.counselingType,
    date: formatDate(a.requestedDate),
    time: a.requestedTime,
    status: a.status,
  }));

  return sendSuccess(res, { message: "Recent appointments", data });
});

const recentAttendance = asyncHandler(async (_req, res) => {
  const rows = await Student.find({ status: "Active" })
    .sort({ updatedAt: -1 })
    .limit(5)
    .select("name hallTicketNo department attendancePercentage todayStatus");

  const data = rows.map((s) => ({
    id: s._id,
    student: s.name,
    hallTicketNo: s.hallTicketNo,
    department: s.department,
    attendancePercentage: s.attendancePercentage,
    attendance: s.attendancePercentage,
    status: s.todayStatus === "Unknown" ? "Present" : s.todayStatus,
    todayStatus: s.todayStatus === "Unknown" ? "Present" : s.todayStatus,
  }));

  return sendSuccess(res, { message: "Recent attendance", data });
});

const recentCounseling = asyncHandler(async (_req, res) => {
  const rows = await CounselingSession.find()
    .sort({ sessionDate: -1 })
    .limit(5)
    .populate("student", "name")
    .populate("counselor", "name");

  const data = rows.map((s) => ({
    id: s._id,
    student: s.student?.name || "—",
    counselor: s.counselor?.name || "—",
    type: s.counselingType,
    counselingType: s.counselingType,
    status: s.status,
    date: formatDate(s.sessionDate),
  }));

  return sendSuccess(res, { message: "Recent counseling", data });
});

const snapshot = asyncHandler(async (_req, res) => {
  const [students, counselors, weekSessions] = await Promise.all([
    Student.countDocuments({ status: "Active" }),
    Counselor.countDocuments({ status: "Active" }),
    CounselingSession.countDocuments({
      sessionDate: { $gte: startOfWeek(), $lte: endOfWeek() },
    }),
  ]);

  return sendSuccess(res, {
    message: "System snapshot",
    data: {
      studentsPerCounselor: counselors ? Number((students / counselors).toFixed(1)) : 0,
      attendanceThreshold: `${THRESHOLD()}%`,
      thisWeekSessions: weekSessions,
    },
  });
});

module.exports = {
  getDashboard,
  recentAppointments,
  recentAttendance,
  recentCounseling,
  snapshot,
};

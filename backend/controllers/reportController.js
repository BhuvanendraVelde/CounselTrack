const Student = require("../models/Student");
const Counselor = require("../models/Counselor");
const Appointment = require("../models/Appointment");
const CounselingSession = require("../models/CounselingSession");
const Feedback = require("../models/Feedback");
const { asyncHandler, sendSuccess } = require("../utils/response");
const { THRESHOLD } = require("../utils/attendanceRules");
const buildStudentMatch = (query) => {
  const match = { status: "Active" };
  if (query.department && query.department !== "all") match.department = query.department;
  if (query.year && query.year !== "all") match.year = String(query.year);
  if (query.section && query.section !== "all") match.section = query.section;
  if (query.counselor) match.assignedCounselor = query.counselor;
  return match;
};
const attendanceReport = asyncHandler(async (req, res) => {
  const students = await Student.find(buildStudentMatch(req.query));
  const totalStudents = students.length;
  const averageAttendance = totalStudents ? Math.round(students.reduce((a, s) => a + s.attendancePercentage, 0) / totalStudents) : 0;
  const deptMap = {};
  students.forEach((s) => { if (!deptMap[s.department]) deptMap[s.department] = { count: 0, sum: 0 }; deptMap[s.department].count += 1; deptMap[s.department].sum += s.attendancePercentage; });
  return sendSuccess(res, { message: "Attendance report", data: {
    totalStudents, averageAttendance, studentsBelow75: students.filter((s) => s.attendancePercentage < THRESHOLD()).length,
    presentCount: students.filter((s) => s.todayStatus === "Present").length, absentCount: students.filter((s) => s.todayStatus === "Absent").length,
    departmentWise: Object.entries(deptMap).map(([department, v]) => ({ department, averageAttendance: Math.round(v.sum / v.count), students: v.count })),
  }});
});
const counselingReport = asyncHandler(async (req, res) => {
  const sessionFilter = {};
  if (req.query.counselor) sessionFilter.counselor = req.query.counselor;
  const sessions = await CounselingSession.find(sessionFilter).populate("student", "department").populate("counselor", "name");
  const byType = {}, byCounselor = {}, byDept = {}, byMonth = {};
  sessions.forEach((s) => {
    byType[s.counselingType] = (byType[s.counselingType] || 0) + 1;
    const cName = s.counselor && s.counselor.name ? s.counselor.name : "Unknown";
    byCounselor[cName] = (byCounselor[cName] || 0) + 1;
    const dept = s.student && s.student.department ? s.student.department : "Unknown";
    byDept[dept] = (byDept[dept] || 0) + 1;
    const month = new Date(s.sessionDate).toLocaleString("en", { month: "short" });
    byMonth[month] = (byMonth[month] || 0) + 1;
  });
  return sendSuccess(res, { message: "Counseling report", data: {
    totalSessions: sessions.length, completedSessions: sessions.filter((s) => s.status === "Completed").length,
    ongoingSessions: sessions.filter((s) => s.status === "Ongoing").length,
    counselingNeededStudents: await Student.countDocuments({ counselingStatus: { $in: ["Counseling Needed", "Active Case"] } }),
    sessionsByDepartment: byDept, sessionsByCounselingType: byType, sessionsByCounselor: byCounselor, monthlySessionCount: byMonth,
  }});
});
const appointmentReport = asyncHandler(async (req, res) => {
  const filter = {}; if (req.query.counselor) filter.counselor = req.query.counselor;
  const rows = await Appointment.find(filter);
  const count = (status) => rows.filter((r) => r.status === status).length;
  return sendSuccess(res, { message: "Appointment report", data: { totalAppointments: rows.length, pending: count("Pending"), approved: count("Approved"), rejected: count("Rejected"), completed: count("Completed"), cancelled: count("Cancelled"), rescheduled: count("Rescheduled") } });
});
const feedbackReport = asyncHandler(async (_req, res) => {
  const rows = await Feedback.find();
  const avg = rows.length ? rows.reduce((a, f) => a + f.rating, 0) / rows.length : 0;
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  rows.forEach((f) => { distribution[f.rating] = (distribution[f.rating] || 0) + 1; });
  return sendSuccess(res, { message: "Feedback report", data: { totalResponses: rows.length, averageRating: Math.round(avg * 10) / 10, distribution } });
});
const counselorReport = asyncHandler(async (_req, res) => {
  const counselors = await Counselor.find({ status: "Active" });
  const data = await Promise.all(counselors.map(async (c) => {
    const assigned = await Student.countDocuments({ assignedCounselor: c._id });
    const sessions = await CounselingSession.countDocuments({ counselor: c._id });
    const fb = await Feedback.find({ counselor: c._id });
    const avg = fb.length ? fb.reduce((a, f) => a + f.rating, 0) / fb.length : 0;
    return { id: c._id, name: c.name, employeeId: c.employeeId, department: c.department, assigned, sessions, averageFeedback: Math.round(avg * 10) / 10 };
  }));
  return sendSuccess(res, { message: "Counselor performance report", data });
});
const departmentReport = asyncHandler(async (_req, res) => {
  const students = await Student.find({ status: "Active" });
  const sessions = await CounselingSession.find().populate("student", "department");
  const depts = [...new Set(students.map((s) => s.department))];
  const data = depts.map((department) => {
    const deptStudents = students.filter((s) => s.department === department);
    const deptSessions = sessions.filter((s) => s.student && s.student.department === department);
    return { department, students: deptStudents.length, averageAttendance: deptStudents.length ? Math.round(deptStudents.reduce((a, s) => a + s.attendancePercentage, 0) / deptStudents.length) : 0, sessions: deptSessions.length, counselingNeeded: deptStudents.filter((s) => s.counselingStatus !== "Normal").length };
  });
  return sendSuccess(res, { message: "Department report", data });
});
module.exports = { attendanceReport, counselingReport, appointmentReport, feedbackReport, counselorReport, departmentReport };

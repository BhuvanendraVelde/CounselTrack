const Attendance = require("../models/Attendance");
const Appointment = require("../models/Appointment");
const THRESHOLD = () => Number(process.env.ATTENDANCE_THRESHOLD || 75);
async function applyAttendanceRules(student) {
  const records = await Attendance.find({ student: student._id }).sort({ date: 1 });
  const totalClasses = records.length;
  const classesAttended = records.filter((r) => r.status === "Present").length;
  const attendancePercentage = totalClasses === 0 ? 100 : Math.round((classesAttended / totalClasses) * 100);
  const reasons = [];
  let counselingStatus = "Normal";
  if (attendancePercentage < THRESHOLD()) { reasons.push("Low Attendance"); counselingStatus = "Counseling Needed"; }
  let streak = 0, maxStreak = 0;
  for (const r of records) { if (r.status === "Absent") { streak += 1; maxStreak = Math.max(maxStreak, streak); } else streak = 0; }
  if (maxStreak >= 3) { reasons.push("3 Consecutive Absences"); counselingStatus = "Counseling Needed"; }
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthAbsences = records.filter((r) => r.status === "Absent" && r.date >= monthStart).length;
  if (monthAbsences > 5) { reasons.push("More Than 5 Monthly Absences"); counselingStatus = "Counseling Needed"; }
  const missed = await Appointment.countDocuments({ student: student._id, status: { $in: ["Rejected", "Cancelled"] } });
  if (missed >= 3) { reasons.push("Repeated Missed Appointments"); counselingStatus = "Active Case"; }
  const start = new Date(); start.setHours(0,0,0,0);
  const end = new Date(); end.setHours(23,59,59,999);
  const today = records.find((r) => r.date >= start && r.date <= end);
  student.totalClasses = totalClasses;
  student.classesAttended = classesAttended;
  student.attendancePercentage = attendancePercentage;
  student.counselingStatus = counselingStatus;
  student.counselingReasons = [...new Set(reasons)];
  student.todayStatus = today ? today.status : "Unknown";
  await student.save();
  return student;
}
function getCounselingReasonLabel(student) {
  if (!student.counselingReasons || student.counselingReasons.length === 0) {
    return student.attendancePercentage < THRESHOLD() ? "Low Attendance" : "N/A";
  }
  return student.counselingReasons.join(", ");
}
module.exports = { applyAttendanceRules, getCounselingReasonLabel, THRESHOLD };

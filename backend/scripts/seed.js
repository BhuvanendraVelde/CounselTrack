require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const connectDB = require("../config/db");
const Admin = require("../models/Admin");
const Counselor = require("../models/Counselor");
const Student = require("../models/Student");
const Appointment = require("../models/Appointment");
const CounselingSession = require("../models/CounselingSession");
const Feedback = require("../models/Feedback");
const Attendance = require("../models/Attendance");
const { applyAttendanceRules } = require("../utils/attendanceRules");

const DEPARTMENTS = ["CSE", "ECE", "EEE", "MECH", "CIVIL", "IT"];
const first = ["Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Ananya", "Diya", "Kavya", "Riya"];
const last = ["Sharma", "Verma", "Reddy", "Patel", "Kumar", "Rao", "Gupta", "Iyer"];

async function seed() {
  await connectDB();

  console.log("Clearing existing data...");
  await Promise.all([
    Admin.deleteMany({}),
    Counselor.deleteMany({}),
    Student.deleteMany({}),
    Appointment.deleteMany({}),
    CounselingSession.deleteMany({}),
    Feedback.deleteMany({}),
    Attendance.deleteMany({}),
  ]);

  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
  const admin = await Admin.create({
    name: process.env.ADMIN_NAME || "Admin User",
    email: process.env.ADMIN_EMAIL || "admin@college.edu",
    username: process.env.ADMIN_USERNAME || "admin",
    mobile: "9876543210",
    password: adminPassword,
    isFirstLogin: false,
  });
  console.log(`Admin created: ${admin.username}`);

  const counselorNames = [
    "Dr. Ramesh Nair",
    "Dr. Sunita Rao",
    "Dr. Prakash Iyer",
    "Dr. Meena Kumari",
    "Dr. Arun Patel",
    "Dr. Kavita Menon",
  ];

  const counselors = [];
  for (let i = 0; i < counselorNames.length; i++) {
    const empId = `EMP${String(2001 + i).padStart(4, "0")}`;
    const c = await Counselor.create({
      employeeId: empId,
      name: counselorNames[i],
      email: `${empId.toLowerCase()}@college.edu`,
      mobile: `98${String(76543210 + i * 111).slice(0, 8)}`,
      department: DEPARTMENTS[i % DEPARTMENTS.length],
      designation: "Counselor",
      password: empId,
      isFirstLogin: true,
    });
    counselors.push(c);
  }
  console.log(`Counselors created: ${counselors.length}`);

  const students = [];
  for (let i = 0; i < 42; i++) {
    const dept = DEPARTMENTS[i % DEPARTMENTS.length];
    const name = `${first[i % first.length]} ${last[(i + 3) % last.length]}`;
    const hallTicketNo = `22${dept.slice(0, 2)}${String(1001 + i).padStart(4, "0")}`;
    const counselor = counselors[i % counselors.length];
    const s = await Student.create({
      hallTicketNo,
      name,
      email: `${hallTicketNo.toLowerCase()}@college.edu`,
      mobile: `9${String(800000000 + i * 12345).slice(0, 9)}`,
      department: dept,
      year: String((i % 4) + 1),
      section: ["A", "B", "C"][i % 3],
      password: hallTicketNo,
      isFirstLogin: true,
      assignedCounselor: counselor._id,
      attendancePercentage: 55 + ((i * 7) % 45),
    });
    students.push(s);
  }
  console.log(`Students created: ${students.length}`);

  const today = new Date();
  const attendanceDocs = [];
  for (let d = 0; d < 10; d++) {
    const date = new Date(today);
    date.setDate(today.getDate() - d);
    date.setHours(0, 0, 0, 0);
    for (let i = 0; i < students.length; i++) {
      const lowAttendance = i % 4 === 0;
      attendanceDocs.push({
        student: students[i]._id,
        date,
        status: lowAttendance && d < 4 ? "Absent" : (i + d) % 5 === 0 ? "Absent" : "Present",
        source: "import",
      });
    }
  }
  await Attendance.insertMany(attendanceDocs, { ordered: false });
  console.log("Attendance inserted");

  for (const s of students) {
    await applyAttendanceRules(s);
  }
  console.log("Attendance rules applied");

  const types = ["Academic", "Personal", "Career", "Attendance"];
  const aptStatus = ["Pending", "Approved", "Rejected", "Completed", "Rescheduled"];
  for (let i = 0; i < 14; i++) {
    const student = students[i];
    await Appointment.create({
      student: student._id,
      counselor: student.assignedCounselor,
      counselingType: types[i % 4],
      reason: "Guidance requested",
      requestedDate: new Date(Date.now() + i * 86400000),
      requestedTime: `${9 + (i % 8)}:00`,
      status: aptStatus[i % 5],
    });
  }

  for (let i = 0; i < 18; i++) {
    const student = students[i];
    await CounselingSession.create({
      student: student._id,
      counselor: student.assignedCounselor,
      counselingType: types[i % 4],
      sessionDate: new Date(Date.now() - i * 86400000),
      status: i % 6 === 0 ? "Ongoing" : "Completed",
      discussion: "Discussed academic progress",
      counselorRemarks: "Progress noted. Follow-up scheduled.",
      actionPlan: "Weekly study plan",
    });
  }

  for (let i = 0; i < 12; i++) {
    const student = students[i];
    await Feedback.create({
      student: student._id,
      counselor: student.assignedCounselor,
      rating: 3 + (i % 3),
      comments: "Very helpful session, felt heard and supported.",
      status: i % 3 === 0 ? "New" : "Reviewed",
    });
  }

  console.log("Seed completed successfully.");
  console.log("Login:");
  console.log(`  Admin: ${admin.username} / (ADMIN_PASSWORD)`);
  console.log(`  Counselor: ${counselors[0].employeeId} / ${counselors[0].employeeId}`);
  console.log(`  Student: ${students[0].hallTicketNo} / ${students[0].hallTicketNo}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const studentSchema = new mongoose.Schema({
  hallTicketNo: { type: String, required: true, unique: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  mobile: { type: String, default: "" },
  department: { type: String, required: true, trim: true },
  year: { type: String, required: true, trim: true },
  section: { type: String, required: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, default: "student", enum: ["student"] },
  assignedCounselor: { type: mongoose.Schema.Types.ObjectId, ref: "Counselor", default: null },
  status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
  isFirstLogin: { type: Boolean, default: false },
  attendancePercentage: { type: Number, default: 100, min: 0, max: 100 },
  totalClasses: { type: Number, default: 0 },
  classesAttended: { type: Number, default: 0 },
  counselingStatus: { type: String, enum: ["Normal", "Counseling Needed", "Active Case"], default: "Normal" },
  counselingReasons: [{ type: String }],
  todayStatus: { type: String, enum: ["Present", "Absent", "Unknown"], default: "Unknown" },
  avatarUrl: { type: String, default: "" },
}, { timestamps: true });
studentSchema.pre("save", async function (next) {
  if (!this.isModified("password") || !this.password) return next();
  if (String(this.password).startsWith("$2")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
studentSchema.methods.comparePassword = function (c) { return bcrypt.compare(c, this.password); };
studentSchema.methods.toSafeObject = function () {
  const counselor = this.assignedCounselor;
  const counselorName = counselor && typeof counselor === "object" && counselor.name ? counselor.name : counselor ? String(counselor) : "Unassigned";
  return {
    id: this._id, hallTicketNo: this.hallTicketNo, hallTicket: this.hallTicketNo, name: this.name, email: this.email, mobile: this.mobile,
    department: this.department, year: this.year, section: this.section, role: "student",
    assignedCounselor: counselor && counselor._id ? counselor._id : counselor, counselor: counselorName,
    status: this.status, isFirstLogin: this.isFirstLogin, attendancePercentage: this.attendancePercentage, attendance: this.attendancePercentage,
    totalClasses: this.totalClasses, classesAttended: this.classesAttended, counselingStatus: this.counselingStatus, counselingReasons: this.counselingReasons,
    todayStatus: this.todayStatus === "Unknown" ? "Present" : this.todayStatus, avatarUrl: this.avatarUrl, createdAt: this.createdAt, updatedAt: this.updatedAt,
  };
};
module.exports = mongoose.model("Student", studentSchema);

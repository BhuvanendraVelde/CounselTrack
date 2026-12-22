const mongoose = require("mongoose");
const attendanceSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  date: { type: Date, required: true },
  status: { type: String, enum: ["Present", "Absent"], required: true },
  totalClasses: { type: Number, default: 0 },
  classesAttended: { type: Number, default: 0 },
  attendancePercentage: { type: Number, default: 0 },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
  source: { type: String, enum: ["manual", "import"], default: "manual" },
}, { timestamps: true });
attendanceSchema.index({ student: 1, date: 1 }, { unique: true });
module.exports = mongoose.model("Attendance", attendanceSchema);

const mongoose = require("mongoose");
const counselingSessionSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  counselor: { type: mongoose.Schema.Types.ObjectId, ref: "Counselor", required: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null },
  counselingType: { type: String, enum: ["Academic", "Personal", "Career", "Attendance", "Other"], required: true },
  sessionDate: { type: Date, required: true },
  status: { type: String, enum: ["Ongoing", "Completed"], default: "Ongoing" },
  discussion: { type: String, default: "" },
  counselorRemarks: { type: String, default: "" },
  actionPlan: { type: String, default: "" },
  followUpDate: { type: Date },
}, { timestamps: true });
module.exports = mongoose.model("CounselingSession", counselingSessionSchema);

const mongoose = require("mongoose");
const appointmentSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  counselor: { type: mongoose.Schema.Types.ObjectId, ref: "Counselor", required: true },
  counselingType: { type: String, enum: ["Academic", "Personal", "Career", "Attendance", "Other"], required: true },
  reason: { type: String, default: "" },
  requestedDate: { type: Date, required: true },
  requestedTime: { type: String, required: true },
  status: { type: String, enum: ["Pending", "Approved", "Rejected", "Rescheduled", "Completed", "Cancelled"], default: "Pending" },
  remarks: { type: String, default: "" },
  rescheduleDate: { type: Date },
  rescheduleTime: { type: String },
}, { timestamps: true });
appointmentSchema.index({ counselor: 1, status: 1 });
appointmentSchema.index({ student: 1, createdAt: -1 });
module.exports = mongoose.model("Appointment", appointmentSchema);

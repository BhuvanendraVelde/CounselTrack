const mongoose = require("mongoose");
const feedbackSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  counselor: { type: mongoose.Schema.Types.ObjectId, ref: "Counselor", required: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null },
  session: { type: mongoose.Schema.Types.ObjectId, ref: "CounselingSession", default: null },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comments: { type: String, default: "" },
  status: { type: String, enum: ["New", "Reviewed"], default: "New" },
}, { timestamps: true });
module.exports = mongoose.model("Feedback", feedbackSchema);

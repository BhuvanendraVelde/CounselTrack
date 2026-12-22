const mongoose = require("mongoose");
const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, required: true },
  role: { type: String, enum: ["admin", "counselor", "student"], required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ["appointment", "attendance", "assignment", "counseling", "feedback", "system"], default: "system" },
  relatedId: { type: mongoose.Schema.Types.ObjectId, default: null },
  href: { type: String, default: "" },
  isRead: { type: Boolean, default: false },
}, { timestamps: true });
notificationSchema.index({ recipient: 1, role: 1, createdAt: -1 });
module.exports = mongoose.model("Notification", notificationSchema);

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const counselorSchema = new mongoose.Schema({
  employeeId: { type: String, required: true, unique: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  mobile: { type: String, default: "" },
  department: { type: String, required: true, trim: true },
  designation: { type: String, default: "Counselor" },
  password: { type: String, required: true, select: false },
  role: { type: String, default: "counselor", enum: ["counselor"] },
  status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
  isFirstLogin: { type: Boolean, default: false },
  avatarUrl: { type: String, default: "" },
}, { timestamps: true });
counselorSchema.pre("save", async function (next) {
  if (!this.isModified("password") || !this.password) return next();
  if (String(this.password).startsWith("$2")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
counselorSchema.methods.comparePassword = function (c) { return bcrypt.compare(c, this.password); };
counselorSchema.methods.toSafeObject = function () {
  return { id: this._id, employeeId: this.employeeId, empId: this.employeeId, name: this.name, email: this.email, mobile: this.mobile, department: this.department, designation: this.designation, role: "counselor", status: this.status, isFirstLogin: this.isFirstLogin, avatarUrl: this.avatarUrl };
};
module.exports = mongoose.model("Counselor", counselorSchema);

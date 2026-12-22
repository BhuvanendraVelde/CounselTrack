const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const adminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  username: { type: String, required: true, unique: true, trim: true },
  mobile: { type: String, default: "" },
  password: { type: String, required: true, select: false },
  role: { type: String, default: "admin", enum: ["admin"] },
  status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
  isFirstLogin: { type: Boolean, default: false },
  avatarUrl: { type: String, default: "" },
}, { timestamps: true });
adminSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
adminSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};
adminSchema.methods.toSafeObject = function () {
  return { id: this._id, name: this.name, email: this.email, username: this.username, mobile: this.mobile, role: "admin", status: this.status, isFirstLogin: this.isFirstLogin, avatarUrl: this.avatarUrl };
};
module.exports = mongoose.model("Admin", adminSchema);

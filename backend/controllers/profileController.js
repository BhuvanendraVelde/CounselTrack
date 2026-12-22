const Student = require("../models/Student");
const Counselor = require("../models/Counselor");
const Admin = require("../models/Admin");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");
const { getProfile: gp, updateProfile: up, changePassword: cp } = (() => {
  const getModel = (role) => role === "admin" ? Admin : role === "counselor" ? Counselor : Student;
  return {
    getProfile: asyncHandler(async (req, res) => {
      let user = req.user;
      if (req.userRole === "student") {
        user = await Student.findById(req.userId).populate("assignedCounselor", "name employeeId department");
      }
      return sendSuccess(res, { message: "Profile fetched", data: { ...user.toSafeObject(), role: req.userRole } });
    }),
    updateProfile: asyncHandler(async (req, res) => {
      const user = await getModel(req.userRole).findById(req.userId);
      if (!user) throw new AppError("User not found", 404, "NOT_FOUND");
      if (req.body.name !== undefined) user.name = req.body.name;
      if (req.body.email !== undefined) user.email = req.body.email;
      if (req.body.mobile !== undefined) user.mobile = req.body.mobile;
      if (req.body.phone !== undefined) user.mobile = req.body.phone;
      if (req.body.avatarUrl !== undefined) user.avatarUrl = req.body.avatarUrl;
      await user.save();
      return sendSuccess(res, { message: "Profile updated successfully", data: { ...user.toSafeObject(), role: req.userRole } });
    }),
    changePassword: asyncHandler(async (req, res) => {
      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword) throw new AppError("Current and new password are required", 400, "MISSING_FIELDS");
      if (String(newPassword).length < 6) throw new AppError("New password must be at least 6 characters", 400, "WEAK_PASSWORD");
      const user = await getModel(req.userRole).findById(req.userId).select("+password");
      if (!user) throw new AppError("User not found", 404, "NOT_FOUND");
      const ok = await user.comparePassword(currentPassword);
      if (!ok) throw new AppError("Current password is incorrect", 400, "WRONG_PASSWORD");
      user.password = newPassword;
      user.isFirstLogin = false;
      await user.save();
      return sendSuccess(res, { message: "Password updated successfully" });
    }),
  };
})();
module.exports = { getProfile: gp, updateProfile: up, changePassword: cp };

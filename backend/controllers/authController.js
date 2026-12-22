const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const Student = require("../models/Student");
const Counselor = require("../models/Counselor");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");

const signToken = (user, role) =>
  jwt.sign({ id: user._id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  });

async function findUserByUsername(username) {
  const value = String(username || "").trim();
  if (!value) return null;

  const admin = await Admin.findOne({
    $or: [{ username: value }, { email: value.toLowerCase() }],
  }).select("+password");
  if (admin) return { user: admin, role: "admin" };

  const counselor = await Counselor.findOne({
    $or: [{ employeeId: value.toUpperCase() }, { email: value.toLowerCase() }],
  }).select("+password");
  if (counselor) return { user: counselor, role: "counselor" };

  const student = await Student.findOne({
    $or: [{ hallTicketNo: value.toUpperCase() }, { email: value.toLowerCase() }],
  }).select("+password");
  if (student) return { user: student, role: "student" };

  return null;
}

const login = asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    throw new AppError("Username and password are required", 400, "MISSING_FIELDS");
  }

  const found = await findUserByUsername(String(username).trim());
  if (!found) throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS");

  const { user, role } = found;
  const rawPassword = String(password).trim();
  let match = await user.comparePassword(rawPassword);
  if (!match && role !== "admin") {
    match = await user.comparePassword(rawPassword.toUpperCase());
  }
  if (!match && role !== "admin") {
    match = await user.comparePassword(rawPassword.toLowerCase());
  }
  if (!match) throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS");
  if (user.status !== "Active") throw new AppError("Account is inactive", 403, "ACCOUNT_INACTIVE");

  const token = signToken(user, role);
  const safe = user.toSafeObject();
  const payloadUser = {
    id: safe.id,
    name: safe.name,
    role,
    isFirstLogin: false,
    email: safe.email,
  };

  return res.status(200).json({
    success: true,
    message: "Login successful",
    token,
    user: payloadUser,
    data: { token, user: payloadUser },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    throw new AppError("Current and new password are required", 400, "MISSING_FIELDS");
  }
  if (String(newPassword).length < 6) {
    throw new AppError("New password must be at least 6 characters", 400, "WEAK_PASSWORD");
  }

  let user;
  if (req.userRole === "admin") user = await Admin.findById(req.userId).select("+password");
  else if (req.userRole === "counselor") user = await Counselor.findById(req.userId).select("+password");
  else user = await Student.findById(req.userId).select("+password");

  if (!user) throw new AppError("User not found", 404, "NOT_FOUND");

  const ok = await user.comparePassword(currentPassword);
  if (!ok) throw new AppError("Current password is incorrect", 400, "WRONG_PASSWORD");

  user.password = newPassword;
  user.isFirstLogin = false;
  await user.save();

  return sendSuccess(res, { message: "Password changed successfully" });
});

const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    message: "Profile fetched",
    data: { ...req.user.toSafeObject(), role: req.userRole },
  });
});

module.exports = { login, changePassword, me, signToken };

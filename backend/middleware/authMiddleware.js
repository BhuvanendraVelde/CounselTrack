const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const Student = require("../models/Student");
const Counselor = require("../models/Counselor");
const { AppError, asyncHandler } = require("../utils/response");
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  const token = header.split(" ")[1];
  let decoded;
  try { decoded = jwt.verify(token, process.env.JWT_SECRET); }
  catch (e) { throw new AppError("Invalid or expired token", 401, "INVALID_TOKEN"); }
  let user = null;
  if (decoded.role === "admin") user = await Admin.findById(decoded.id);
  else if (decoded.role === "counselor") user = await Counselor.findById(decoded.id);
  else if (decoded.role === "student") user = await Student.findById(decoded.id);
  if (!user) throw new AppError("User not found", 401, "UNAUTHORIZED");
  if (user.status !== "Active") throw new AppError("Account is inactive", 403, "ACCOUNT_INACTIVE");
  req.user = user; req.userRole = decoded.role; req.userId = user._id;
  next();
});
module.exports = { protect };

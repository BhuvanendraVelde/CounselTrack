const { AppError } = require("../utils/response");
const requireRole = (...roles) => (req, res, next) => {
  if (!req.userRole || !roles.includes(req.userRole)) return next(new AppError("You do not have permission for this action", 403, "FORBIDDEN"));
  next();
};
module.exports = {
  requireRole,
  requireAdmin: requireRole("admin"),
  requireCounselor: requireRole("counselor"),
  requireStudent: requireRole("student"),
  requireAdminOrCounselor: requireRole("admin", "counselor"),
};

const { AppError } = require("../utils/response");
const notFound = (req, res, next) => next(new AppError("Route not found: " + req.method + " " + req.originalUrl, 404, "NOT_FOUND"));
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let code = err.code || "SERVER_ERROR";
  if (err.name === "ValidationError") { statusCode = 400; code = "VALIDATION_ERROR"; message = Object.values(err.errors).map((e) => e.message).join(", "); }
  if (err.code === 11000) { statusCode = 409; code = "DUPLICATE"; const field = Object.keys(err.keyPattern || {})[0] || "field"; message = "Duplicate value for " + field; }
  if (err.name === "CastError") { statusCode = 400; code = "INVALID_ID"; message = "Invalid resource id"; }
  if (err.name === "MulterError") { statusCode = 400; code = "UPLOAD_ERROR"; message = err.message; }
  if (process.env.NODE_ENV !== "production") console.error("[" + req.method + "] " + req.originalUrl, err.message);
  res.status(statusCode).json({ success: false, message, error: code });
};
module.exports = { notFound, errorHandler };

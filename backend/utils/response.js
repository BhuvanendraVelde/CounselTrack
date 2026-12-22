class AppError extends Error {
  constructor(message, statusCode = 500, code = "SERVER_ERROR") {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
  }
}
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const sendSuccess = (res, { message = "Success", data = null, statusCode = 200, meta } = {}) => {
  const payload = { success: true, message };
  if (data !== null && data !== undefined) payload.data = data;
  if (meta) payload.meta = meta;
  return res.status(statusCode).json(payload);
};
const sendError = (res, { message = "Error", statusCode = 500, code = "SERVER_ERROR", errors } = {}) => {
  const payload = { success: false, message, error: code };
  if (errors) payload.errors = errors;
  return res.status(statusCode).json(payload);
};
module.exports = { AppError, asyncHandler, sendSuccess, sendError };

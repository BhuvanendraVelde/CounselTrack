const path = require("path");
const fs = require("fs");
const multer = require("multer");
const { AppError } = require("../utils/response");
const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => cb(null, Date.now() + "-" + Math.round(Math.random() * 1e9) + path.extname(file.originalname).toLowerCase()),
});
const allowedExt = new Set([".xlsx", ".xls", ".csv"]);
const allowedMimes = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
  "application/csv",
  "text/plain",
  "application/octet-stream",
]);
const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = String(file.mimetype || "").toLowerCase();
  if (!allowedExt.has(ext)) return cb(new AppError("Only .xlsx, .xls, or .csv files are allowed", 400, "INVALID_FILE_TYPE"));
  if (mime && !allowedMimes.has(mime)) return cb(new AppError("Invalid file MIME type", 400, "INVALID_FILE_TYPE"));
  cb(null, true);
};
const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });
module.exports = { uploadExcel: upload.single("file"), uploadDir };

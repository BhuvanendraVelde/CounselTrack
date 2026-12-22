const fs = require("fs");
const XLSX = require("xlsx");
const { AppError } = require("./response");
const normalizeHeader = (h) => String(h || "").trim().toLowerCase().replace(/[\s_\-./]+/g, "");
const HEADER_ALIASES = {
  hallticketno: "hallTicketNo", hallticket: "hallTicketNo", hallticketnumber: "hallTicketNo",
  name: "name", email: "email", mobile: "mobile", phone: "mobile", department: "department", dept: "department",
  year: "year", section: "section", sec: "section", date: "date", status: "status", attendance: "attendance",
  attendancepercentage: "attendance", todaystatus: "status",
};
function readExcelRows(filePath) {
  if (!fs.existsSync(filePath)) throw new AppError("Uploaded file not found", 400, "FILE_MISSING");
  const workbook = XLSX.readFile(filePath, { cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new AppError("Excel file has no sheets", 400, "EMPTY_SHEET");
  const raw = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "", raw: false });
  if (!raw.length) throw new AppError("Excel file has no data rows", 400, "EMPTY_DATA");
  return raw.map((row, index) => {
    const mapped = {};
    Object.entries(row).forEach(([key, value]) => {
      const alias = HEADER_ALIASES[normalizeHeader(key)];
      if (alias) mapped[alias] = typeof value === "string" ? value.trim() : value;
    });
    return { row: index + 2, ...mapped };
  });
}
function requireColumns(rows, required) {
  if (!rows.length) throw new AppError("No rows to process", 400, "EMPTY_DATA");
  const sampleKeys = Object.keys(rows[0]).filter((k) => k !== "row");
  const missing = required.filter((r) => !sampleKeys.includes(r));
  if (missing.length) throw new AppError("Missing required columns: " + missing.join(", "), 400, "MISSING_COLUMNS");
}
function cleanupFile(filePath) {
  try { if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch (e) {}
}
module.exports = { readExcelRows, requireColumns, cleanupFile, normalizeHeader };

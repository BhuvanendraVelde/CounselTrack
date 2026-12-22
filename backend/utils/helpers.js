function startOfWeek(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}
function endOfWeek(date = new Date()) {
  const start = startOfWeek(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return end;
}
function startOfDay(date = new Date()) { const d = new Date(date); d.setHours(0, 0, 0, 0); return d; }
function endOfDay(date = new Date()) { const d = new Date(date); d.setHours(23, 59, 59, 999); return d; }
function parsePagination(query, defaults = { page: 1, limit: 10 }) {
  const page = Math.max(1, parseInt(query.page, 10) || defaults.page);
  const limit = Math.min(500, Math.max(1, parseInt(query.limit, 10) || defaults.limit));
  return { page, limit, skip: (page - 1) * limit };
}
function escapeRegex(str = "") { return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function formatDate(d) { if (!d) return ""; return new Date(d).toISOString().slice(0, 10); }
module.exports = { startOfWeek, endOfWeek, startOfDay, endOfDay, parsePagination, escapeRegex, formatDate };

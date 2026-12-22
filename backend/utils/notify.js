const Notification = require("../models/Notification");
async function createNotification({ recipient, role, title, message, type = "system", relatedId = null, href = "" }) {
  return Notification.create({ recipient, role, title, message, type, relatedId, href });
}
async function notifyAdmins(Admin, payload) {
  const admins = await Admin.find({ status: "Active" }).select("_id");
  await Promise.all(admins.map((a) => createNotification({ ...payload, recipient: a._id, role: "admin" })));
}
module.exports = { createNotification, notifyAdmins };

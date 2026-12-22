const Notification = require("../models/Notification");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");
const listNotifications = asyncHandler(async (req, res) => {
  const rows = await Notification.find({ recipient: req.userId, role: req.userRole }).sort({ createdAt: -1 }).limit(50);
  return sendSuccess(res, {
    message: "Notifications fetched",
    data: rows.map((n) => ({ id: n._id, title: n.title, body: n.message, message: n.message, type: n.type, read: n.isRead, isRead: n.isRead, href: n.href, createdAt: n.createdAt })),
    meta: { unread: rows.filter((n) => !n.isRead).length },
  });
});
const markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.userId, role: req.userRole }, { isRead: true }, { new: true });
  if (!n) throw new AppError("Notification not found", 404, "NOT_FOUND");
  return sendSuccess(res, { message: "Notification marked as read" });
});
const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ recipient: req.userId, role: req.userRole, isRead: false }, { $set: { isRead: true } });
  return sendSuccess(res, { message: "All notifications marked as read" });
});
module.exports = { listNotifications, markRead, markAllRead };

const Feedback = require("../models/Feedback");
const Appointment = require("../models/Appointment");
const CounselingSession = require("../models/CounselingSession");
const Student = require("../models/Student");
const Admin = require("../models/Admin");
const { AppError, asyncHandler, sendSuccess } = require("../utils/response");
const { parsePagination, escapeRegex, formatDate } = require("../utils/helpers");
const { createNotification, notifyAdmins } = require("../utils/notify");

const mapFeedback = (f) => ({
  id: f._id,
  student: f.student?.name || f.student,
  counselor: f.counselor?.name || f.counselor,
  rating: f.rating,
  comment: f.comments,
  comments: f.comments,
  date: formatDate(f.createdAt),
  status: f.status,
  appointment: f.appointment,
});

const listFeedback = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};

  if (req.userRole === "student") filter.student = req.userId;
  if (req.userRole === "counselor") filter.counselor = req.userId;
  if (req.query.rating && req.query.rating !== "all") filter.rating = Number(req.query.rating);
  if (req.query.status && req.query.status !== "all") filter.status = req.query.status;

  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), "i");
    const students = await Student.find({ name: rx }).select("_id");
    filter.$or = [{ comments: rx }, { student: { $in: students.map((s) => s._id) } }];
  }

  const [total, rows] = await Promise.all([
    Feedback.countDocuments(filter),
    Feedback.find(filter)
      .populate("student", "name")
      .populate("counselor", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
  ]);

  return sendSuccess(res, {
    message: "Feedback fetched",
    data: rows.map(mapFeedback),
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

const getFeedback = asyncHandler(async (req, res) => {
  const f = await Feedback.findById(req.params.id)
    .populate("student", "name")
    .populate("counselor", "name");
  if (!f) throw new AppError("Feedback not found", 404, "NOT_FOUND");
  return sendSuccess(res, { message: "Feedback fetched", data: mapFeedback(f) });
});

const createFeedback = asyncHandler(async (req, res) => {
  const { rating, comments, appointmentId, sessionId } = req.body;
  if (!rating || rating < 1 || rating > 5) {
    throw new AppError("Rating must be between 1 and 5", 400, "INVALID_RATING");
  }

  let studentId = req.userId;
  let counselorId;

  if (req.userRole !== "student") {
    throw new AppError("Only students can submit feedback", 403, "FORBIDDEN");
  }

  if (appointmentId) {
    const apt = await Appointment.findById(appointmentId);
    if (!apt || String(apt.student) !== String(req.userId)) {
      throw new AppError("Invalid appointment", 400, "INVALID_APPOINTMENT");
    }
    counselorId = apt.counselor;
  } else if (sessionId) {
    const ses = await CounselingSession.findById(sessionId);
    if (!ses || String(ses.student) !== String(req.userId)) {
      throw new AppError("Invalid session", 400, "INVALID_SESSION");
    }
    counselorId = ses.counselor;
  } else {
    const student = await Student.findById(req.userId);
    if (!student?.assignedCounselor) {
      throw new AppError("No assigned counselor for feedback", 400, "NO_COUNSELOR");
    }
    counselorId = student.assignedCounselor;
  }

  const feedback = await Feedback.create({
    student: studentId,
    counselor: counselorId,
    appointment: appointmentId || null,
    session: sessionId || null,
    rating: Number(rating),
    comments: comments || "",
    status: "New",
  });

  await createNotification({
    recipient: counselorId,
    role: "counselor",
    title: "New feedback received",
    message: `You received a ${rating}-star rating`,
    type: "feedback",
    relatedId: feedback._id,
  });

  await notifyAdmins(Admin, {
    title: "New student feedback",
    message: `Rating: ${rating}/5`,
    type: "feedback",
    relatedId: feedback._id,
    href: "/feedback",
  });

  await feedback.populate("student", "name");
  await feedback.populate("counselor", "name");

  return sendSuccess(res, {
    statusCode: 201,
    message: "Feedback submitted",
    data: mapFeedback(feedback),
  });
});

const markReviewed = asyncHandler(async (req, res) => {
  if (req.userRole !== "admin") throw new AppError("Only admin can review feedback", 403, "FORBIDDEN");
  const f = await Feedback.findByIdAndUpdate(req.params.id, { status: "Reviewed" }, { new: true })
    .populate("student", "name")
    .populate("counselor", "name");
  if (!f) throw new AppError("Feedback not found", 404, "NOT_FOUND");
  return sendSuccess(res, { message: "Feedback marked as reviewed", data: mapFeedback(f) });
});

const markAllReviewed = asyncHandler(async (req, res) => {
  if (req.userRole !== "admin") throw new AppError("Only admin can review feedback", 403, "FORBIDDEN");
  const result = await Feedback.updateMany({ status: "New" }, { $set: { status: "Reviewed" } });
  return sendSuccess(res, {
    message: "All feedback marked as reviewed",
    data: { modified: result.modifiedCount },
  });
});

const summary = asyncHandler(async (_req, res) => {
  const agg = await Feedback.aggregate([
    { $group: { _id: null, averageRating: { $avg: "$rating" }, totalResponses: { $sum: 1 } } },
  ]);
  return res.status(200).json({
    success: true,
    message: "Feedback summary",
    averageRating: agg[0] ? Math.round(agg[0].averageRating * 10) / 10 : 0,
    totalResponses: agg[0]?.totalResponses || 0,
    data: {
      averageRating: agg[0] ? Math.round(agg[0].averageRating * 10) / 10 : 0,
      totalResponses: agg[0]?.totalResponses || 0,
    },
  });
});

module.exports = {
  listFeedback,
  getFeedback,
  createFeedback,
  markReviewed,
  markAllReviewed,
  summary,
};

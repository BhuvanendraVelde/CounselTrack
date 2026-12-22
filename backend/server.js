require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");
const PORT = process.env.PORT || 5000;

async function backfillCompletedSessions() {
  const Appointment = require("./models/Appointment");
  const CounselingSession = require("./models/CounselingSession");
  const completed = await Appointment.find({ status: "Completed" }).select("_id student counselor counselingType remarks requestedDate");
  let created = 0;
  for (const a of completed) {
    const exists = await CounselingSession.exists({ appointment: a._id });
    if (exists) continue;
    const type = ["Academic", "Personal", "Career", "Attendance", "Other"].includes(a.counselingType) ? a.counselingType : "Academic";
    await CounselingSession.create({
      student: a.student,
      counselor: a.counselor,
      appointment: a._id,
      counselingType: type,
      sessionDate: a.requestedDate || new Date(),
      status: "Completed",
      counselorRemarks: a.remarks || "",
    });
    created += 1;
  }
  if (created) console.log("Backfilled " + created + " counseling session(s) from completed appointments");
}

const start = async () => {
  try {
    await connectDB();
    await backfillCompletedSessions();
    app.listen(PORT, () => console.log("CounselTrack API listening on http://localhost:" + PORT));
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
};
start();

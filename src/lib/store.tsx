import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import type { Student, Counselor, Appointment, Session, Feedback } from "@/lib/mock-data";
import { api, getErrorMessage, unwrap } from "@/lib/api";
import { getRole, roleLabel, type UserRole } from "@/lib/auth";

export interface AdminProfile {
  name: string;
  email: string;
  phone: string;
  role: string;
  avatarDataUrl?: string;
  password: string;
  hallTicket?: string;
  empId?: string;
  department?: string;
  year?: string;
  section?: string;
  attendance?: number;
  counselor?: string;
  todayStatus?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  href?: string;
}

export interface AttendanceUpload {
  id: string;
  filename: string;
  date: string;
  records: number;
}

export interface DashboardStats {
  totalStudents: number;
  totalCounselors: number;
  pendingAppointments: number;
  counselingNeeded: number;
  absentToday: number;
  completedSessions: number;
  averageFeedback: number;
  activeCases: number;
}

interface AppState {
  role: UserRole;
  students: Student[];
  counselors: Counselor[];
  appointments: Appointment[];
  sessions: Session[];
  feedbacks: Feedback[];
  profile: AdminProfile;
  notifications: AppNotification[];
  attendanceHistory: AttendanceUpload[];
  reportsGenerated: number;
  passwords: Record<string, string>;
  stats: DashboardStats;
  snapshot: { studentsPerCounselor: number; attendanceThreshold: string; thisWeekSessions: number };
  loading: boolean;
}

interface StoreApi extends AppState {
  addStudent: (s: Omit<Student, "id"> & { id?: string }) => Student;
  updateStudent: (id: string, patch: Partial<Student>) => void;
  deleteStudent: (id: string) => void;
  addStudentsBulk: (list: Student[]) => number;
  importStudentsFile: (file: File) => Promise<void>;
  importAttendanceFile: (file: File) => Promise<void>;
  addCounselor: (c: Omit<Counselor, "id" | "assigned"> & { id?: string }) => Counselor;
  updateCounselor: (id: string, patch: Partial<Counselor>) => void;
  deleteCounselor: (id: string) => void;
  assignCounselor: (studentIds: string[], counselorName: string) => void;
  updateAppointment: (id: string, patch: Partial<Appointment> & { discussion?: string; counselorRemarks?: string; actionPlan?: string }) => void;
  addStudentSession: (studentId: string, notes: { type?: string; discussion: string; counselorRemarks: string; actionPlan: string }) => Promise<void>;
  addAppointment: (a: Omit<Appointment, "id"> & { reason?: string }) => Appointment;
  submitFeedback: (input: { rating: number; comments: string; sessionId?: string }) => Promise<void>;
  updateSession: (id: string, patch: Partial<Session>) => void;
  markFeedbackReviewed: (id: string) => void;
  markAllFeedbackReviewed: () => void;
  updateProfile: (patch: Partial<AdminProfile>) => void;
  changePassword: (current: string, next: string) => { ok: boolean; error?: string };
  resetEntityPassword: (id: string, defaultPassword: string) => string;
  addNotification: (n: Omit<AppNotification, "id" | "read" | "createdAt">) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  pushAttendanceUpload: (u: Omit<AttendanceUpload, "id">) => void;
  applyAttendanceRows: (rows: { hallTicket: string; attendance?: number; todayStatus?: Student["todayStatus"] }[]) => number;
  bumpReportsGenerated: () => void;
  signOut: () => void;
  recalculateAssigned: () => void;
  refresh: () => Promise<void>;
}

const defaultProfile: AdminProfile = {
  name: "Admin User",
  email: "admin@college.edu",
  phone: "",
  role: "Administrator",
  password: "",
};

const emptyStats: DashboardStats = {
  totalStudents: 0,
  totalCounselors: 0,
  pendingAppointments: 0,
  counselingNeeded: 0,
  absentToday: 0,
  completedSessions: 0,
  averageFeedback: 0,
  activeCases: 0,
};

function looksLikeId(value: string) {
  return /^[a-f0-9]{24}$/i.test(value);
}

function displayName(value: unknown, fallback = "") {
  if (value && typeof value === "object" && "name" in (value as object)) {
    return String((value as { name?: string }).name || fallback);
  }
  const text = String(value || "");
  if (!text || looksLikeId(text) || text === "[object Object]") return fallback;
  return text;
}

function mapStudent(s: Record<string, unknown>): Student {
  return {
    id: String(s.id || s._id),
    hallTicket: String(s.hallTicket || s.hallTicketNo || ""),
    name: String(s.name || ""),
    email: String(s.email || ""),
    mobile: String(s.mobile || ""),
    department: String(s.department || ""),
    year: String(s.year || ""),
    section: String(s.section || ""),
    counselor: displayName(s.counselor, displayName(s.assignedCounselor, "Unassigned")),
    status: (s.status as Student["status"]) || "Active",
    attendance: Number(s.attendance ?? s.attendancePercentage ?? 0),
    todayStatus: (s.todayStatus as Student["todayStatus"]) || "Present",
    counselingStatus: s.counselingStatus ? String(s.counselingStatus) : undefined,
    counselingReasons: Array.isArray(s.counselingReasons) ? (s.counselingReasons as string[]) : undefined,
  };
}

function mapCounselor(c: Record<string, unknown>): Counselor {
  return {
    id: String(c.id || c._id),
    empId: String(c.empId || c.employeeId || ""),
    name: String(c.name || ""),
    email: String(c.email || ""),
    mobile: String(c.mobile || ""),
    department: String(c.department || ""),
    assigned: Number(c.assigned ?? 0),
    status: (c.status as Counselor["status"]) || "Active",
  };
}

function mapAppointment(a: Record<string, unknown>): Appointment {
  return {
    id: String(a.id || a._id),
    student: displayName(a.student),
    counselor: displayName(a.counselor),
    date: String(a.date || a.requestedDate || ""),
    time: String(a.time || a.requestedTime || ""),
    type: String(a.type || a.counselingType || ""),
    status: (a.status as Appointment["status"]) || "Pending",
  };
}

function mapSession(s: Record<string, unknown>): Session {
  return {
    id: String(s.id || s._id),
    student: displayName(s.student),
    counselor: displayName(s.counselor),
    date: String(s.date || s.sessionDate || ""),
    type: String(s.type || s.counselingType || ""),
    status: (s.status as Session["status"]) || "Ongoing",
    remarks: String(s.remarks || s.counselorRemarks || ""),
    discussion: s.discussion ? String(s.discussion) : "",
    actionPlan: s.actionPlan ? String(s.actionPlan) : "",
    createdAt: s.createdAt ? String(s.createdAt) : "",
  };
}

function mapFeedback(f: Record<string, unknown>): Feedback {
  return {
    id: String(f.id || f._id),
    student: String(f.student || ""),
    counselor: String(f.counselor || ""),
    rating: Number(f.rating || 0),
    comment: String(f.comment || f.comments || ""),
    date: String(f.date || ""),
    status: (f.status as Feedback["status"]) || "New",
  };
}

const StoreContext = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>({
    role: getRole(),
    students: [],
    counselors: [],
    appointments: [],
    sessions: [],
    feedbacks: [],
    profile: defaultProfile,
    notifications: [],
    attendanceHistory: [],
    reportsGenerated: 0,
    passwords: {},
    stats: emptyStats,
    snapshot: { studentsPerCounselor: 0, attendanceThreshold: "75%", thisWeekSessions: 0 },
    loading: true,
  });

  const refresh = useCallback(async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("ct_token") : null;
    const role = getRole();
    if (!token) {
      setState((s) => ({ ...s, loading: false, role }));
      return;
    }
    try {
      const listParams = { params: { page: 1, limit: 200 } };
      const shared = [
        api.get("/appointments", listParams),
        api.get("/counseling", listParams),
        api.get("/feedback", listParams),
        api.get("/notifications"),
        api.get("/profile"),
      ] as const;

      let studentList: Student[] = [];
      let counselorList: Counselor[] = [];
      let dash: Partial<DashboardStats> = {};
      let snap: AppState["snapshot"] | null = null;
      let appointmentsRes;
      let sessionsRes;
      let feedbacksRes;
      let notificationsRes;
      let profileRes;

      if (role === "admin") {
        const [students, counselors, appointments, sessions, feedbacks, notifications, profile, dashboard, snapshot] =
          await Promise.all([
            api.get("/students", listParams),
            api.get("/counselors", { params: { page: 1, limit: 100 } }),
            ...shared,
            api.get("/admin/dashboard"),
            api.get("/admin/dashboard/snapshot"),
          ]);
        studentList = ((unwrap(students) as Record<string, unknown>[]) || []).map(mapStudent);
        counselorList = ((unwrap(counselors) as Record<string, unknown>[]) || []).map(mapCounselor);
        appointmentsRes = appointments;
        sessionsRes = sessions;
        feedbacksRes = feedbacks;
        notificationsRes = notifications;
        profileRes = profile;
        dash = (dashboard.data?.data || dashboard.data) as DashboardStats;
        snap = unwrap(snapshot) as AppState["snapshot"];
      } else if (role === "counselor") {
        const [students, appointments, sessions, feedbacks, notifications, profile, dashboard] = await Promise.all([
          api.get("/counselor/students"),
          ...shared,
          api.get("/counselor/dashboard"),
        ]);
        studentList = ((unwrap(students) as Record<string, unknown>[]) || []).map(mapStudent);
        appointmentsRes = appointments;
        sessionsRes = sessions;
        feedbacksRes = feedbacks;
        notificationsRes = notifications;
        profileRes = profile;
        const cDash = (unwrap(dashboard) || {}) as Record<string, unknown>;
        dash = {
          totalStudents: Number(cDash.totalAssignedStudents ?? studentList.length),
          totalCounselors: 1,
          pendingAppointments: Number(cDash.pendingRequests ?? 0),
          counselingNeeded: Number(cDash.counselingNeededStudents ?? 0),
          absentToday: Number(cDash.todaysAbsentStudents ?? 0),
          completedSessions: Number(cDash.completedSessions ?? 0),
          averageFeedback: 0,
          activeCases: Number(cDash.activeCases ?? 0),
        };
        const fbRows = ((unwrap(feedbacks) as Record<string, unknown>[]) || []);
        if (fbRows.length) {
          dash.averageFeedback = Math.round((fbRows.reduce((a, f) => a + Number(f.rating || 0), 0) / fbRows.length) * 10) / 10;
        }
        snap = {
          studentsPerCounselor: studentList.length,
          attendanceThreshold: "75%",
          thisWeekSessions: Number(cDash.todaysAppointments ?? 0),
        };
      } else {
        const [appointments, sessions, feedbacks, notifications, profile] = await Promise.all([...shared]);
        appointmentsRes = appointments;
        sessionsRes = sessions;
        feedbacksRes = feedbacks;
        notificationsRes = notifications;
        profileRes = profile;
      }

      const profileData = unwrap(profileRes) as Record<string, unknown>;
      const appointmentList = ((unwrap(appointmentsRes) as Record<string, unknown>[]) || []).map(mapAppointment);
      const sessionList = ((unwrap(sessionsRes) as Record<string, unknown>[]) || [])
        .map(mapSession)
        .sort((a, b) => (b.createdAt || b.date || "").localeCompare(a.createdAt || a.date || "") || String(b.id).localeCompare(String(a.id)));
      const feedbackList = ((unwrap(feedbacksRes) as Record<string, unknown>[]) || []).map(mapFeedback);
      const notes = ((unwrap(notificationsRes) as Record<string, unknown>[]) || []).map((n) => ({
        id: String(n.id),
        title: String(n.title),
        body: String(n.body || n.message || ""),
        read: Boolean(n.read ?? n.isRead),
        createdAt: String(n.createdAt || ""),
        href: n.href ? String(n.href) : undefined,
      }));

      if (role === "student") {
        studentList = [mapStudent(profileData)];
        dash = {
          totalStudents: 1,
          totalCounselors: profileData.counselor ? 1 : 0,
          pendingAppointments: appointmentList.filter((a) => a.status === "Pending").length,
          counselingNeeded: Number(profileData.attendancePercentage ?? profileData.attendance ?? 100) < 75 ? 1 : 0,
          absentToday: String(profileData.todayStatus) === "Absent" ? 1 : 0,
          completedSessions: sessionList.filter((s) => s.status === "Completed").length,
          averageFeedback: feedbackList.length
            ? Math.round((feedbackList.reduce((a, f) => a + f.rating, 0) / feedbackList.length) * 10) / 10
            : 0,
          activeCases: appointmentList.filter((a) => ["Pending", "Approved", "Rescheduled"].includes(a.status)).length,
        };
        snap = {
          studentsPerCounselor: 1,
          attendanceThreshold: "75%",
          thisWeekSessions: sessionList.length,
        };
      }

      setState((s) => ({
        ...s,
        role,
        loading: false,
        students: studentList,
        counselors: counselorList,
        appointments: appointmentList,
        sessions: sessionList,
        feedbacks: feedbackList,
        notifications: notes,
        stats: {
          totalStudents: dash.totalStudents ?? studentList.length,
          totalCounselors: dash.totalCounselors ?? counselorList.length,
          pendingAppointments: dash.pendingAppointments ?? 0,
          counselingNeeded: dash.counselingNeeded ?? 0,
          absentToday: dash.absentToday ?? 0,
          completedSessions: dash.completedSessions ?? 0,
          averageFeedback: dash.averageFeedback ?? 0,
          activeCases: dash.activeCases ?? 0,
        },
        snapshot: snap || s.snapshot,
        profile: {
          name: String(profileData.name || "User"),
          email: String(profileData.email || ""),
          phone: String(profileData.mobile || profileData.phone || ""),
          role: roleLabel(role),
          avatarDataUrl: profileData.avatarUrl ? String(profileData.avatarUrl) : undefined,
          password: "",
          hallTicket: profileData.hallTicketNo ? String(profileData.hallTicketNo) : undefined,
          empId: profileData.employeeId ? String(profileData.employeeId) : undefined,
          department: profileData.department ? String(profileData.department) : undefined,
          year: profileData.year ? String(profileData.year) : undefined,
          section: profileData.section ? String(profileData.section) : undefined,
          attendance: profileData.attendancePercentage != null ? Number(profileData.attendancePercentage) : undefined,
          counselor: profileData.counselor ? String(profileData.counselor) : undefined,
          todayStatus: profileData.todayStatus ? String(profileData.todayStatus) : undefined,
        },
      }));
    } catch (err) {
      setState((s) => ({ ...s, loading: false, role }));
      if ((err as { response?: { status?: number } })?.response?.status !== 401) {
        toast.error(getErrorMessage(err, "Could not load data from server"));
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addStudent: StoreApi["addStudent"] = useCallback((input) => {
    const temp: Student = {
      id: input.id ?? `tmp-${Date.now()}`,
      hallTicket: input.hallTicket,
      name: input.name,
      email: input.email,
      mobile: input.mobile,
      department: input.department,
      year: input.year,
      section: input.section,
      counselor: input.counselor ?? "Unassigned",
      status: input.status ?? "Active",
      attendance: input.attendance ?? 100,
      todayStatus: input.todayStatus ?? "Present",
    };
    setState((s) => ({ ...s, students: [temp, ...s.students] }));
    void api
      .post("/students", {
        hallTicketNo: input.hallTicket,
        name: input.name,
        email: input.email,
        mobile: input.mobile,
        department: input.department,
        year: input.year,
        section: input.section,
      })
      .then(() => refresh())
      .catch((err) => toast.error(getErrorMessage(err, "Could not add student")));
    return temp;
  }, [refresh]);

  const updateStudent: StoreApi["updateStudent"] = useCallback((id, patch) => {
    setState((s) => ({
      ...s,
      students: s.students.map((st) => (st.id === id ? { ...st, ...patch } : st)),
    }));
    void api
      .put(`/students/${id}`, {
        ...patch,
        hallTicketNo: patch.hallTicket,
      })
      .then(() => refresh())
      .catch((err) => toast.error(getErrorMessage(err)));
  }, [refresh]);

  const deleteStudent: StoreApi["deleteStudent"] = useCallback((id) => {
    setState((s) => ({ ...s, students: s.students.filter((st) => st.id !== id) }));
    void api.delete(`/students/${id}`).catch((err) => toast.error(getErrorMessage(err)));
  }, []);

  const addStudentsBulk: StoreApi["addStudentsBulk"] = useCallback((list) => {
    list.forEach((s) => {
      void api.post("/students", {
        hallTicketNo: s.hallTicket,
        name: s.name,
        email: s.email,
        mobile: s.mobile,
        department: s.department,
        year: s.year,
        section: s.section,
      });
    });
    setTimeout(() => void refresh(), 800);
    return list.length;
  }, [refresh]);

  const importStudentsFile: StoreApi["importStudentsFile"] = useCallback(async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await api.post("/students/import", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const data = unwrap(res) as { successful: number; failed: number };
    toast.success(`Imported ${data.successful} students${data.failed ? `, ${data.failed} failed` : ""}`);
    await refresh();
  }, [refresh]);

  const importAttendanceFile: StoreApi["importAttendanceFile"] = useCallback(async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await api.post("/attendance/import", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const data = unwrap(res) as { successful: number; failed: number };
    toast.success(`Attendance uploaded · ${data.successful} updated`);
    await refresh();
  }, [refresh]);

  const addCounselor: StoreApi["addCounselor"] = useCallback((input) => {
    const temp: Counselor = {
      id: input.id ?? `tmp-${Date.now()}`,
      empId: input.empId,
      name: input.name,
      email: input.email,
      mobile: input.mobile,
      department: input.department,
      assigned: 0,
      status: input.status ?? "Active",
    };
    setState((s) => ({ ...s, counselors: [temp, ...s.counselors] }));
    void api
      .post("/counselors", {
        employeeId: input.empId,
        name: input.name,
        email: input.email,
        mobile: input.mobile,
        department: input.department,
        status: input.status,
      })
      .then(() => refresh())
      .catch((err) => toast.error(getErrorMessage(err)));
    return temp;
  }, [refresh]);

  const updateCounselor: StoreApi["updateCounselor"] = useCallback((id, patch) => {
    setState((s) => ({
      ...s,
      counselors: s.counselors.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
    void api
      .put(`/counselors/${id}`, { ...patch, employeeId: patch.empId })
      .then(() => refresh())
      .catch((err) => toast.error(getErrorMessage(err)));
  }, [refresh]);

  const deleteCounselor: StoreApi["deleteCounselor"] = useCallback((id) => {
    setState((s) => ({ ...s, counselors: s.counselors.filter((c) => c.id !== id) }));
    void api.delete(`/counselors/${id}`).catch((err) => toast.error(getErrorMessage(err)));
  }, []);

  const assignCounselor: StoreApi["assignCounselor"] = useCallback((studentIds, counselorName) => {
    setState((s) => {
      const counselor = s.counselors.find((c) => c.name === counselorName);
      if (counselor) {
        void api.post("/assignments", { studentIds, counselorId: counselor.id }).then(() => refresh());
      }
      return {
        ...s,
        students: s.students.map((st) =>
          studentIds.includes(st.id) ? { ...st, counselor: counselorName } : st,
        ),
      };
    });
  }, [refresh]);

  const updateAppointment: StoreApi["updateAppointment"] = useCallback((id, patch) => {
    setState((s) => {
      const apt = s.appointments.find((a) => a.id === id);
      const appointments = s.appointments.map((a) => (a.id === id ? { ...a, ...patch } : a));
      let sessions = s.sessions;
      if (patch.status === "Completed" && apt && !sessions.some((sess) => sess.id === `session-${id}`)) {
        sessions = [
          {
            id: `session-${id}`,
            student: apt.student,
            counselor: apt.counselor,
            date: new Date().toISOString().slice(0, 10),
            type: apt.type || "Academic",
            status: "Completed",
            remarks: String(patch.counselorRemarks || ""),
            discussion: String(patch.discussion || ""),
            actionPlan: String(patch.actionPlan || ""),
            createdAt: new Date().toISOString(),
          },
          ...sessions,
        ];
      }
      return { ...s, appointments, sessions };
    });
    if (patch.status) {
      void api
        .patch(`/appointments/${id}/status`, {
          status: patch.status,
          rescheduleDate: patch.date,
          rescheduleTime: patch.time,
          remarks: patch.counselorRemarks,
          discussion: patch.discussion,
          counselorRemarks: patch.counselorRemarks,
          actionPlan: patch.actionPlan,
        })
        .then(() => refresh())
        .catch((err) => toast.error(getErrorMessage(err)));
    }
  }, [refresh]);

  const addStudentSession: StoreApi["addStudentSession"] = useCallback(async (studentId, notes) => {
    try {
      await api.post("/counseling", {
        studentId,
        counselingType: notes.type || "Academic",
        discussion: notes.discussion,
        counselorRemarks: notes.counselorRemarks,
        actionPlan: notes.actionPlan,
        status: "Completed",
      });
      toast.success("Session notes saved to Counseling Records");
      await refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not save session notes"));
      throw err;
    }
  }, [refresh]);

  const addAppointment: StoreApi["addAppointment"] = useCallback((input) => {
    const temp: Appointment = { ...input, id: `tmp-${Date.now()}` };
    setState((s) => ({ ...s, appointments: [temp, ...s.appointments] }));
    const role = getRole();
    const payload =
      role === "student"
        ? {
            counselingType: input.type,
            requestedDate: input.date,
            requestedTime: input.time,
            reason: input.reason || "Counseling requested",
          }
        : {
            studentId: state.students.find((st) => st.name === input.student)?.id,
            counselingType: input.type,
            requestedDate: input.date,
            requestedTime: input.time,
            reason: input.reason || "Scheduled by admin",
          };
    void api
      .post("/appointments", payload)
      .then(() => refresh())
      .catch((err) => toast.error(getErrorMessage(err)));
    return temp;
  }, [refresh, state.students]);

  const submitFeedback: StoreApi["submitFeedback"] = useCallback(async (input) => {
    await api.post("/feedback", {
      rating: input.rating,
      comments: input.comments,
      sessionId: input.sessionId,
    });
    toast.success("Feedback submitted");
    await refresh();
  }, [refresh]);

  const updateSession: StoreApi["updateSession"] = useCallback((id, patch) => {
    setState((s) => ({
      ...s,
      sessions: s.sessions.map((ses) => (ses.id === id ? { ...ses, ...patch } : ses)),
    }));
    void api.put(`/counseling/${id}`, {
      status: patch.status,
      counselorRemarks: patch.remarks,
    }).then(() => refresh());
  }, [refresh]);

  const markFeedbackReviewed: StoreApi["markFeedbackReviewed"] = useCallback((id) => {
    setState((s) => ({
      ...s,
      feedbacks: s.feedbacks.map((f) => (f.id === id ? { ...f, status: "Reviewed" } : f)),
    }));
    void api.patch(`/feedback/${id}/review`);
  }, []);

  const markAllFeedbackReviewed: StoreApi["markAllFeedbackReviewed"] = useCallback(() => {
    setState((s) => ({
      ...s,
      feedbacks: s.feedbacks.map((f) => ({ ...f, status: "Reviewed" })),
    }));
    void api.patch("/feedback/read-all");
  }, []);

  const updateProfile: StoreApi["updateProfile"] = useCallback((patch) => {
    setState((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
    void api
      .put("/profile", {
        name: patch.name,
        email: patch.email,
        mobile: patch.phone,
        avatarUrl: patch.avatarDataUrl,
      })
      .catch((err) => toast.error(getErrorMessage(err)));
  }, []);

  const changePassword: StoreApi["changePassword"] = useCallback((current, next) => {
    if (next.length < 6) return { ok: false, error: "New password must be at least 6 characters" };
    api
      .post("/profile/change-password", { currentPassword: current, newPassword: next })
      .then(() => {
        toast.success("Password updated");
        const userRaw = localStorage.getItem("ct_user");
        if (userRaw) {
          const u = JSON.parse(userRaw);
          u.isFirstLogin = false;
          localStorage.setItem("ct_user", JSON.stringify(u));
        }
      })
      .catch((err) => toast.error(getErrorMessage(err, "Could not update password")));
    return { ok: true };
  }, []);

  const resetEntityPassword: StoreApi["resetEntityPassword"] = useCallback((id, defaultPassword) => {
    const isStudent = state.students.some((s) => s.id === id);
    void api
      .patch(`/${isStudent ? "students" : "counselors"}/${id}/reset-password`)
      .catch((err) => toast.error(getErrorMessage(err)));
    return defaultPassword;
  }, [state.students]);

  const addNotification: StoreApi["addNotification"] = useCallback(() => {
    /* notifications are created on the server */
  }, []);

  const markNotificationRead: StoreApi["markNotificationRead"] = useCallback((id) => {
    setState((s) => ({
      ...s,
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    void api.patch(`/notifications/${id}/read`);
  }, []);

  const markAllNotificationsRead: StoreApi["markAllNotificationsRead"] = useCallback(() => {
    setState((s) => ({
      ...s,
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    }));
    void api.patch("/notifications/read-all");
  }, []);

  const pushAttendanceUpload: StoreApi["pushAttendanceUpload"] = useCallback((u) => {
    setState((s) => ({
      ...s,
      attendanceHistory: [{ ...u, id: `AU-${Date.now()}` }, ...s.attendanceHistory],
    }));
  }, []);

  const applyAttendanceRows: StoreApi["applyAttendanceRows"] = useCallback((rows) => {
    /* Prefer importAttendanceFile for real Excel. This fallback posts per-student if IDs exist. */
    let updated = 0;
    rows.forEach((row) => {
      const student = state.students.find(
        (s) => s.hallTicket.toUpperCase() === row.hallTicket.toUpperCase(),
      );
      if (!student) return;
      updated += 1;
      void api.post("/attendance", {
        studentId: student.id,
        date: new Date().toISOString().slice(0, 10),
        status: row.todayStatus || "Present",
      });
    });
    setTimeout(() => void refresh(), 800);
    return updated;
  }, [refresh, state.students]);

  const bumpReportsGenerated: StoreApi["bumpReportsGenerated"] = useCallback(() => {
    setState((s) => ({ ...s, reportsGenerated: s.reportsGenerated + 1 }));
  }, []);

  const signOut: StoreApi["signOut"] = useCallback(() => {
    localStorage.removeItem("ct_token");
    localStorage.removeItem("ct_user");
    window.location.href = "/login";
  }, []);

  const recalculateAssigned: StoreApi["recalculateAssigned"] = useCallback(() => {
    void refresh();
  }, [refresh]);

  const apiValue = useMemo<StoreApi>(
    () => ({
      ...state,
      addStudent,
      updateStudent,
      deleteStudent,
      addStudentsBulk,
      importStudentsFile,
      importAttendanceFile,
      addCounselor,
      updateCounselor,
      deleteCounselor,
      assignCounselor,
      updateAppointment,
      addAppointment,
      addStudentSession,
      submitFeedback,
      updateSession,
      markFeedbackReviewed,
      markAllFeedbackReviewed,
      updateProfile,
      changePassword,
      resetEntityPassword,
      addNotification,
      markNotificationRead,
      markAllNotificationsRead,
      pushAttendanceUpload,
      applyAttendanceRows,
      bumpReportsGenerated,
      signOut,
      recalculateAssigned,
      refresh,
    }),
    [
      state,
      addStudent,
      updateStudent,
      deleteStudent,
      addStudentsBulk,
      importStudentsFile,
      importAttendanceFile,
      addCounselor,
      updateCounselor,
      deleteCounselor,
      assignCounselor,
      updateAppointment,
      addAppointment,
      addStudentSession,
      submitFeedback,
      updateSession,
      markFeedbackReviewed,
      markAllFeedbackReviewed,
      updateProfile,
      changePassword,
      resetEntityPassword,
      addNotification,
      markNotificationRead,
      markAllNotificationsRead,
      pushAttendanceUpload,
      applyAttendanceRows,
      bumpReportsGenerated,
      signOut,
      recalculateAssigned,
      refresh,
    ],
  );

  return <StoreContext.Provider value={apiValue}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}

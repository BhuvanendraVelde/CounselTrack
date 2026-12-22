import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Users, UserCog, CalendarClock, AlertTriangle, UserX, CheckCircle2,
  Star, ArrowUpRight, Upload, BarChart3, ClipboardList, TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_app/")({
  head: () => ({
    meta: [
      { title: "Dashboard – CounselTrack Admin" },
      { name: "description", content: "Overview of students, counselors, appointments and counseling activity." },
      { property: "og:title", content: "CounselTrack Admin Dashboard" },
      { property: "og:description", content: "Student counseling and guidance management overview." },
    ],
  }),
  component: Dashboard,
});

const toneClass: Record<string, string> = {
  primary: "from-blue-600 to-blue-400",
  indigo: "from-indigo-500 to-indigo-400",
  amber: "from-amber-500 to-amber-400",
  rose: "from-rose-500 to-rose-400",
  orange: "from-orange-500 to-orange-400",
  emerald: "from-emerald-500 to-emerald-400",
  yellow: "from-yellow-500 to-yellow-400",
  sky: "from-sky-500 to-sky-400",
};

function Dashboard() {
  const store = useStore();
  const role = store.role;

  const stats =
    role === "counselor"
      ? [
          { label: "Assigned Students", value: store.stats.totalStudents, icon: Users, tone: "primary", trend: "Your caseload" },
          { label: "Pending Requests", value: store.stats.pendingAppointments, icon: CalendarClock, tone: "amber", trend: "Needs review" },
          { label: "Counseling Needed", value: store.stats.counselingNeeded, icon: AlertTriangle, tone: "rose", trend: "Rule-based flags" },
          { label: "Absent Today", value: store.stats.absentToday, icon: UserX, tone: "orange", trend: "Assigned students" },
          { label: "Completed Sessions", value: store.stats.completedSessions, icon: CheckCircle2, tone: "emerald", trend: "All time" },
          { label: "Avg Feedback", value: store.stats.averageFeedback, icon: Star, tone: "yellow", trend: "of 5.0" },
          { label: "Active Cases", value: store.stats.activeCases, icon: TrendingUp, tone: "sky", trend: "Open appointments" },
          { label: "Today's Appointments", value: store.snapshot.thisWeekSessions, icon: ClipboardList, tone: "indigo", trend: "Scheduled today" },
        ]
      : role === "student"
        ? [
            { label: "My Attendance", value: `${store.profile.attendance ?? store.students[0]?.attendance ?? 0}%`, icon: ClipboardList, tone: "primary", trend: store.profile.todayStatus || "Today" },
            { label: "Pending Requests", value: store.stats.pendingAppointments, icon: CalendarClock, tone: "amber", trend: "Awaiting counselor" },
            { label: "Completed Sessions", value: store.stats.completedSessions, icon: CheckCircle2, tone: "emerald", trend: "Counseling history" },
            { label: "Active Cases", value: store.stats.activeCases, icon: TrendingUp, tone: "sky", trend: "Open appointments" },
            { label: "My Feedback", value: store.feedbacks.length, icon: Star, tone: "yellow", trend: "Submitted" },
            { label: "Notifications", value: store.notifications.filter((n) => !n.read).length, icon: AlertTriangle, tone: "rose", trend: "Unread" },
            { label: "Assigned Counselor", value: store.profile.counselor || store.students[0]?.counselor || "—", icon: UserCog, tone: "indigo", trend: "Auto assigned" },
            { label: "Department", value: store.profile.department || store.students[0]?.department || "—", icon: Users, tone: "orange", trend: store.profile.hallTicket || "" },
          ]
        : [
            { label: "Total Students", value: store.stats.totalStudents, icon: Users, tone: "primary", trend: "Live data" },
            { label: "Total Counselors", value: store.stats.totalCounselors, icon: UserCog, tone: "indigo", trend: `${store.counselors.filter((c) => c.status === "Active").length} active` },
            { label: "Pending Appointments", value: store.stats.pendingAppointments, icon: CalendarClock, tone: "amber", trend: "Needs review" },
            { label: "Counseling Needed", value: store.stats.counselingNeeded, icon: AlertTriangle, tone: "rose", trend: "Low attendance" },
            { label: "Absent Today", value: store.stats.absentToday, icon: UserX, tone: "orange", trend: "Today" },
            { label: "Completed Sessions", value: store.stats.completedSessions, icon: CheckCircle2, tone: "emerald", trend: "All time" },
            { label: "Avg Feedback", value: store.stats.averageFeedback, icon: Star, tone: "yellow", trend: "of 5.0" },
            { label: "Active Cases", value: store.stats.activeCases, icon: TrendingUp, tone: "sky", trend: "Open appointments" },
          ];

  const weekSessions = store.snapshot.thisWeekSessions;
  const quickActions =
    role === "student"
      ? [
          { to: "/appointments", icon: CalendarClock, label: "Request" },
          { to: "/records", icon: ClipboardList, label: "History" },
          { to: "/feedback", icon: Star, label: "Feedback" },
          { to: "/profile", icon: Users, label: "Profile" },
        ]
      : role === "counselor"
        ? [
            { to: "/students", icon: Users, label: "Students" },
            { to: "/appointments", icon: CalendarClock, label: "Requests" },
            { to: "/records", icon: ClipboardList, label: "Sessions" },
            { to: "/feedback", icon: Star, label: "Feedback" },
          ]
        : [
            { to: "/students", icon: Users, label: "Students" },
            { to: "/counselors", icon: UserCog, label: "Counselors" },
            { to: "/attendance", icon: Upload, label: "Attendance" },
            { to: "/reports", icon: BarChart3, label: "Reports" },
          ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${store.profile.name.split(" ")[0]}`}
        description="Here's what's happening across CounselTrack today."
        actions={
          role === "admin" ? (
            <Button asChild className="shadow-md text-white" style={{ background: "var(--gradient-primary)" }}>
              <Link to="/reports"><BarChart3 className="mr-2 h-4 w-4" />View Reports</Link>
            </Button>
          ) : (
            <Button asChild className="shadow-md text-white" style={{ background: "var(--gradient-primary)" }}>
              <Link to="/appointments"><CalendarClock className="mr-2 h-4 w-4" />Appointments</Link>
            </Button>
          )
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="relative overflow-hidden border-border/60 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-elegant)]">
            <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${toneClass[s.tone]}`} />
            <CardContent className="p-4 md:p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{s.label}</div>
                  <div className="mt-2 text-2xl font-bold text-foreground md:text-3xl">{s.value}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{s.trend}</div>
                </div>
                <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-md ${toneClass[s.tone]}`}>
                  <s.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 shadow-[var(--shadow-card)]">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Appointment Requests</CardTitle>
            <Button variant="ghost" size="sm" asChild><Link to="/appointments">View all <ArrowUpRight className="ml-1 h-3 w-3" /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {store.appointments.slice(0, 5).length === 0 && (
              <div className="py-6 text-center text-sm text-muted-foreground">No appointment requests yet.</div>
            )}
            {store.appointments.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-card p-3 transition hover:bg-muted/40">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-foreground">{a.student}</div>
                  <div className="truncate text-xs text-muted-foreground">{a.counselor} · {a.type}</div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="hidden text-right text-xs text-muted-foreground sm:block">
                    <div>{a.date}</div>
                    <div>{a.time}</div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-card)]">
          <CardHeader><CardTitle className="text-base">Quick Actions</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
            {quickActions.map((q) => (
              <Button key={q.to} asChild variant="outline" className="h-auto flex-col gap-2 py-4 hover:border-primary hover:bg-primary/5">
                <Link to={q.to}>
                  <q.icon className="h-5 w-5 text-primary" />
                  <span className="text-xs font-semibold">{q.label}</span>
                </Link>
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-[var(--shadow-card)]">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Attendance</CardTitle>
            <Button variant="ghost" size="sm" asChild><Link to="/attendance">Open <ArrowUpRight className="ml-1 h-3 w-3" /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {store.students.slice(0, 5).map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg border border-border/60 p-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{s.name}</div>
                  <div className="text-xs text-muted-foreground">{s.hallTicket} · {s.department}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={s.attendance < 75 ? "destructive" : "secondary"}>{s.attendance}%</Badge>
                  <StatusBadge status={s.todayStatus} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-card)]">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Counseling Activity</CardTitle>
            <Button variant="ghost" size="sm" asChild><Link to="/records">Open <ArrowUpRight className="ml-1 h-3 w-3" /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {store.sessions.slice(0, 5).map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg border border-border/60 p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 shrink-0 text-primary" />
                    <div className="truncate text-sm font-semibold">{s.student}</div>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">by {s.counselor} · {s.type}</div>
                </div>
                <StatusBadge status={s.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-[var(--shadow-card)]">
        <CardHeader><CardTitle className="text-base">System Snapshot</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <SnapshotStat
            label={role === "student" ? "My Counselor" : "Students / Counselor"}
            value={role === "student" ? String(store.profile.counselor || "Assigned") : String(store.snapshot.studentsPerCounselor)}
          />
          <SnapshotStat label="Attendance Threshold" value={store.snapshot.attendanceThreshold} />
          <SnapshotStat
            label={role === "counselor" ? "Today's Appointments" : "This Week Sessions"}
            value={String(weekSessions)}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function SnapshotStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold text-primary">{value}</div>
    </div>
  );
}

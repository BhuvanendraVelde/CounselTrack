import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { toast } from "sonner";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/admin/page-header";
import { DEPARTMENTS } from "@/lib/mock-data";
import { useStore } from "@/lib/store";
import { downloadText, toCsv } from "@/lib/export";

export const Route = createFileRoute("/_app/reports")({
  head: () => ({ meta: [
    { title: "Reports & Analytics – CounselTrack Admin" },
    { name: "description", content: "Statistical reports on counseling activity and attendance." },
    { property: "og:title", content: "Reports & Analytics" },
    { property: "og:description", content: "Insights into counseling performance and attendance." },
  ] }),
  component: ReportsPage,
});

function ReportsPage() {
  const store = useStore();

  const avgAttendance = useMemo(() => {
    if (store.students.length === 0) return 0;
    return Math.round(store.students.reduce((a, s) => a + s.attendance, 0) / store.students.length);
  }, [store.students]);

  const deptData = useMemo(() => {
    return DEPARTMENTS.map((d) => {
      const deptStudents = store.students.filter((s) => s.department === d);
      const sessions = store.sessions.filter((ses) =>
        deptStudents.some((st) => st.name === ses.student),
      ).length;
      return { dept: d, sessions };
    });
  }, [store.students, store.sessions]);

  const maxVal = Math.max(...deptData.map((d) => d.sessions), 1);

  const monthly = useMemo(() => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"];
    const counts = months.map((_m, i) =>
      store.sessions.filter((s) => {
        const month = Number(String(s.date).split("-")[1]);
        return month === i + 1 || (i === 6 && month >= 7);
      }).length,
    );
    const max = Math.max(...counts, 1);
    return months.map((m, i) => ({ m, h: Math.round((counts[i] / max) * 100) }));
  }, [store.sessions]);

  const exportExcel = () => {
    const csv = toCsv(
      ["metric", "value"],
      [
        ["Total Sessions", store.sessions.length],
        ["Avg Attendance", `${avgAttendance}%`],
        ["Active Counselors", store.counselors.filter((c) => c.status === "Active").length],
        ["Reports Generated", store.reportsGenerated + 1],
        ["Total Students", store.students.length],
        ["Pending Appointments", store.appointments.filter((a) => a.status === "Pending").length],
        ...deptData.map((d) => [`Sessions ${d.dept}`, d.sessions]),
      ],
    );
    downloadText(`counseltrack-report-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    store.bumpReportsGenerated();
    toast.success("Excel exported");
  };

  const exportPdf = () => {
    const lines = [
      "CounselTrack Analytics Report",
      `Generated: ${new Date().toLocaleString()}`,
      "",
      `Total Sessions: ${store.sessions.length}`,
      `Avg Attendance: ${avgAttendance}%`,
      `Active Counselors: ${store.counselors.filter((c) => c.status === "Active").length}`,
      `Students: ${store.students.length}`,
      "",
      "Department Sessions:",
      ...deptData.map((d) => `  ${d.dept}: ${d.sessions}`),
    ];
    downloadText(`counseltrack-report-${new Date().toISOString().slice(0, 10)}.txt`, lines.join("\n"), "text/plain;charset=utf-8");
    store.bumpReportsGenerated();
    toast.success("PDF report downloaded (text)");
  };

  const generateNamed = (name: string) => {
    let rows: (string | number)[][] = [];
    let headers: string[] = [];
    switch (name) {
      case "Department Counseling Report":
        headers = ["department", "students", "sessions"];
        rows = DEPARTMENTS.map((d) => [
          d,
          store.students.filter((s) => s.department === d).length,
          deptData.find((x) => x.dept === d)?.sessions ?? 0,
        ]);
        break;
      case "Attendance Summary":
        headers = ["hallTicket", "name", "attendance", "status"];
        rows = store.students.map((s) => [s.hallTicket, s.name, s.attendance, s.attendance < 75 ? "At Risk" : "OK"]);
        break;
      case "Counselor Performance":
        headers = ["counselor", "assigned", "sessions", "avgFeedback"];
        rows = store.counselors.map((c) => {
          const fb = store.feedbacks.filter((f) => f.counselor === c.name);
          const avg = fb.length ? (fb.reduce((a, f) => a + f.rating, 0) / fb.length).toFixed(1) : "—";
          return [c.name, c.assigned, store.sessions.filter((s) => s.counselor === c.name).length, avg];
        });
        break;
      case "Monthly Counseling Report":
        headers = ["sessionId", "student", "counselor", "date", "type", "status"];
        rows = store.sessions.map((s) => [s.id, s.student, s.counselor, s.date, s.type, s.status]);
        break;
      case "Student Statistics":
        headers = ["department", "year", "count", "avgAttendance"];
        rows = DEPARTMENTS.flatMap((d) =>
          ["1", "2", "3", "4"].map((y) => {
            const list = store.students.filter((s) => s.department === d && s.year === y);
            const avg = list.length ? Math.round(list.reduce((a, s) => a + s.attendance, 0) / list.length) : 0;
            return [d, y, list.length, avg];
          }).filter((r) => Number(r[2]) > 0),
        );
        break;
      default:
        headers = ["id", "student", "counselor", "date", "status"];
        rows = store.appointments.map((a) => [a.id, a.student, a.counselor, a.date, a.status]);
    }
    downloadText(`${name.toLowerCase().replace(/\s+/g, "-")}.csv`, toCsv(headers, rows));
    store.bumpReportsGenerated();
    toast.success(`${name} generated`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Generate and export counseling and attendance reports."
        actions={
          <>
            <Button variant="outline" onClick={exportPdf}><FileDown className="mr-2 h-4 w-4" />Export PDF</Button>
            <Button className="text-white" style={{ background: "var(--gradient-primary)" }} onClick={exportExcel}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />Export Excel
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-4">
        {[
          { label: "Total Sessions", value: store.sessions.length, color: "from-blue-600 to-blue-400" },
          { label: "Avg Attendance", value: `${avgAttendance}%`, color: "from-emerald-500 to-emerald-400" },
          { label: "Active Counselors", value: store.counselors.filter((c) => c.status === "Active").length, color: "from-indigo-500 to-indigo-400" },
          { label: "Reports Generated", value: store.reportsGenerated, color: "from-amber-500 to-amber-400" },
        ].map((s) => (
          <Card key={s.label} className="overflow-hidden shadow-[var(--shadow-card)]">
            <div className={`h-1 bg-gradient-to-r ${s.color}`} />
            <CardContent className="p-5">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</div>
              <div className="mt-2 text-3xl font-bold">{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-[var(--shadow-card)]">
          <CardHeader><CardTitle className="text-base">Department-wise Sessions</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {deptData.map((d) => (
                <div key={d.dept}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium">{d.dept}</span>
                    <span className="text-muted-foreground">{d.sessions} sessions</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${(d.sessions / maxVal) * 100}%`, background: "var(--gradient-primary)" }} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-card)]">
          <CardHeader><CardTitle className="text-base">Monthly Trend</CardTitle></CardHeader>
          <CardContent>
            <div className="flex h-48 items-end justify-between gap-2">
              {monthly.map(({ m, h }) => (
                <div key={m} className="flex flex-1 flex-col items-center gap-2">
                  <div className="w-full rounded-t-md transition hover:opacity-80" style={{ height: `${h}%`, background: "var(--gradient-primary)" }} />
                  <div className="text-xs text-muted-foreground">{m}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[
          "Department Counseling Report",
          "Attendance Summary",
          "Counselor Performance",
          "Monthly Counseling Report",
          "Student Statistics",
          "Appointment Statistics",
        ].map((r) => (
          <Card key={r} className="border-border/60 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-primary hover:shadow-[var(--shadow-elegant)]">
            <CardContent className="p-5">
              <div className="text-sm font-semibold">{r}</div>
              <div className="mt-1 text-xs text-muted-foreground">Generate and export</div>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => generateNamed(r)}>Generate</Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

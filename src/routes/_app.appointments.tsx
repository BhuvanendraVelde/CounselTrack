import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, X, Clock, Search, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { type Appointment } from "@/lib/mock-data";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_app/appointments")({
  head: () => ({ meta: [
    { title: "Appointments – CounselTrack Admin" },
    { name: "description", content: "Monitor and act on counseling appointment requests." },
    { property: "og:title", content: "Appointment Management" },
    { property: "og:description", content: "Approve, reject, or reschedule appointment requests." },
  ] }),
  component: AppointmentsPage,
});

function AppointmentsPage() {
  const store = useStore();
  const isStudent = store.role === "student";
  const canAct = store.role === "admin" || store.role === "counselor";
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [reschedule, setReschedule] = useState<Appointment | null>(null);
  const [completeFor, setCompleteFor] = useState<Appointment | null>(null);
  const [discussion, setDiscussion] = useState("");
  const [sessionNotes, setSessionNotes] = useState("");
  const [actionPlan, setActionPlan] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");

  const filtered = useMemo(() => store.appointments.filter((a) =>
    (status === "all" || a.status === status) &&
    (a.student.toLowerCase().includes(q.toLowerCase()) || a.counselor.toLowerCase().includes(q.toLowerCase()) || a.type.toLowerCase().includes(q.toLowerCase()))
  ), [store.appointments, q, status]);

  const update = (id: string, s: Appointment["status"]) => {
    store.updateAppointment(id, { status: s });
    toast.success(`Appointment ${s}`);
  };

  const confirmComplete = () => {
    if (!completeFor) return;
    if (!sessionNotes.trim()) return toast.error("Please write session notes before completing");
    store.updateAppointment(completeFor.id, {
      status: "Completed",
      discussion,
      counselorRemarks: sessionNotes,
      actionPlan,
    });
    toast.success("Session completed and saved to Counseling Records");
    setCompleteFor(null);
    setDiscussion("");
    setSessionNotes("");
    setActionPlan("");
  };

  const confirmReschedule = () => {
    if (!reschedule) return;
    if (!newDate || !newTime) return toast.error("Pick a new date and time");
    store.updateAppointment(reschedule.id, {
      status: "Rescheduled",
      date: newDate,
      time: newTime,
    });
    store.addNotification({
      title: "Appointment rescheduled",
      body: `${reschedule.id} moved to ${newDate} ${newTime}`,
      href: "/appointments",
    });
    toast.success(`Rescheduled ${reschedule.student}`);
    setReschedule(null);
    setNewDate("");
    setNewTime("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isStudent ? "My Appointments" : "Appointment Management"}
        description={
          isStudent
            ? "Request counseling. Your assigned counselor receives the request automatically."
            : "Approve, reject, or reschedule counseling appointments."
        }
        actions={isStudent ? <StudentRequestDialog /> : store.role === "admin" ? <CreateAppointmentDialog /> : undefined}
      />
      <Card className="shadow-[var(--shadow-card)]">
        <CardContent className="p-4 md:p-6">
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search appointments..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["all", "Pending", "Approved", "Rejected", "Completed", "Rescheduled"].map((s) => (
                  <SelectItem key={s} value={s}>{s === "all" ? "All Status" : s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead className="hidden md:table-cell">Counselor</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="hidden sm:table-cell">Time</TableHead>
                  <TableHead className="hidden lg:table-cell">Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.student}</TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{a.counselor}</TableCell>
                    <TableCell>{a.date}</TableCell>
                    <TableCell className="hidden sm:table-cell">{a.time}</TableCell>
                    <TableCell className="hidden lg:table-cell">{a.type}</TableCell>
                    <TableCell><StatusBadge status={a.status} /></TableCell>
                    <TableCell className="text-right">
                      {canAct && (a.status === "Pending" || a.status === "Approved" || a.status === "Rescheduled") ? (
                      <div className="flex justify-end gap-1">
                        {a.status === "Pending" && (
                          <>
                        <Button size="icon" variant="ghost" className="text-emerald-600" title="Approve" onClick={() => update(a.id, "Approved")}><Check className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" className="text-rose-600" title="Reject" onClick={() => update(a.id, "Rejected")}><X className="h-4 w-4" /></Button>
                          </>
                        )}
                        {(a.status === "Approved" || a.status === "Pending" || a.status === "Rescheduled") && (
                          <Button size="sm" variant="outline" onClick={() => setCompleteFor(a)}>Complete</Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-violet-600"
                          title="Reschedule"
                          onClick={() => {
                            setReschedule(a);
                            setNewDate(a.date);
                            setNewTime(a.time);
                          }}
                        >
                          <Clock className="h-4 w-4" />
                        </Button>
                      </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">{a.status}</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No appointments match filters.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!reschedule} onOpenChange={(o) => !o && setReschedule(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reschedule {reschedule?.student}</DialogTitle></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5"><Label>New Date</Label><Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} /></div>
            <div className="grid gap-1.5"><Label>New Time</Label><Input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReschedule(null)}>Cancel</Button>
            <Button onClick={confirmReschedule} className="text-white" style={{ background: "var(--gradient-primary)" }}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!completeFor} onOpenChange={(o) => !o && setCompleteFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Complete session · {completeFor?.student}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Write notes about this session. They will appear in Counseling Records.</p>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>Discussion</Label>
              <Textarea value={discussion} onChange={(e) => setDiscussion(e.target.value)} placeholder="What was discussed?" />
            </div>
            <div className="grid gap-1.5">
              <Label>Counselor notes</Label>
              <Textarea value={sessionNotes} onChange={(e) => setSessionNotes(e.target.value)} placeholder="Your remarks about the student" />
            </div>
            <div className="grid gap-1.5">
              <Label>Action plan</Label>
              <Textarea value={actionPlan} onChange={(e) => setActionPlan(e.target.value)} placeholder="Follow-up actions" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteFor(null)}>Cancel</Button>
            <Button onClick={confirmComplete} className="text-white" style={{ background: "var(--gradient-primary)" }}>Save & Complete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CreateAppointmentDialog() {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [counselorName, setCounselorName] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [type, setType] = useState("Academic");

  const submit = () => {
    const student = store.students.find((s) => s.id === studentId);
    if (!student) return toast.error("Select a student");
    if (!counselorName) return toast.error("Select a counselor");
    if (!date || !time) return toast.error("Date and time required");
    store.addAppointment({
      student: student.name,
      counselor: counselorName,
      date,
      time,
      type,
      status: "Pending",
    });
    toast.success("Appointment created");
    setOpen(false);
    setStudentId("");
    setCounselorName("");
    setDate("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="text-white" style={{ background: "var(--gradient-primary)" }}>
          <Plus className="mr-2 h-4 w-4" />New Appointment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Create Appointment</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2"><Label>Student</Label>
            <Select value={studentId} onValueChange={(v) => {
              setStudentId(v);
              const st = store.students.find((s) => s.id === v);
              if (st && st.counselor !== "Unassigned") setCounselorName(st.counselor);
            }}>
              <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
              <SelectContent>
                {store.students.slice(0, 80).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name} · {s.hallTicket}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5 sm:col-span-2"><Label>Counselor</Label>
            <Select value={counselorName} onValueChange={setCounselorName}>
              <SelectTrigger><SelectValue placeholder="Select counselor" /></SelectTrigger>
              <SelectContent>
                {store.counselors.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5"><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="grid gap-1.5"><Label>Time</Label><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
          <div className="grid gap-1.5 sm:col-span-2"><Label>Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["Academic", "Personal", "Career", "Attendance"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} className="text-white" style={{ background: "var(--gradient-primary)" }}>Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StudentRequestDialog() {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [type, setType] = useState("Academic");
  const [reason, setReason] = useState("");

  const submit = () => {
    if (!date || !time) return toast.error("Date and time required");
    if (!reason.trim()) return toast.error("Please enter a reason");
    store.addAppointment({
      student: store.profile.name,
      counselor: store.profile.counselor || "Assigned counselor",
      date,
      time,
      type,
      status: "Pending",
      reason,
    } as Appointment & { reason?: string });
    toast.success("Request sent to your assigned counselor");
    setOpen(false);
    setReason("");
    setDate("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="text-white" style={{ background: "var(--gradient-primary)" }}>
          <Plus className="mr-2 h-4 w-4" />Request Appointment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Request Counseling</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">
          You cannot choose a counselor. This request goes to {store.profile.counselor || "your assigned counselor"}.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5"><Label>Preferred Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="grid gap-1.5"><Label>Preferred Time</Label><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
          <div className="grid gap-1.5 sm:col-span-2"><Label>Counseling Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["Academic", "Personal", "Career", "Attendance"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5 sm:col-span-2"><Label>Reason</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why do you need counseling?" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} className="text-white" style={{ background: "var(--gradient-primary)" }}>Submit Request</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Search, Eye, Pencil, Trash2, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DEPARTMENTS, type Counselor, type Student } from "@/lib/mock-data";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_app/counselors")({
  head: () => ({ meta: [
    { title: "Counselors – CounselTrack Admin" },
    { name: "description", content: "Manage counselor accounts and assignments." },
    { property: "og:title", content: "Counselor Management" },
    { property: "og:description", content: "Manage counselor accounts." },
  ] }),
  component: CounselorsPage,
});

function CounselorsPage() {
  const store = useStore();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Counselor | null>(null);
  const [viewStudents, setViewStudents] = useState<Counselor | null>(null);

  const filtered = useMemo(() => store.counselors.filter((c) =>
    c.name.toLowerCase().includes(q.toLowerCase()) || c.empId.toLowerCase().includes(q.toLowerCase())
  ), [store.counselors, q]);

  const assignedStudents = useMemo(() => {
    if (!viewStudents) return [] as Student[];
    return store.students.filter((s) => s.counselor === viewStudents.name);
  }, [viewStudents, store.students]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Counselor Management"
        description="Create, edit, and manage counselor accounts."
        actions={<AddCounselorDialog onAdd={(c) => store.addCounselor(c)} />}
      />
      <Card className="shadow-[var(--shadow-card)]">
        <CardContent className="p-4 md:p-6">
          <div className="relative mb-4 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search counselors..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden lg:table-cell">Email</TableHead>
                  <TableHead className="hidden md:table-cell">Mobile</TableHead>
                  <TableHead>Dept</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs">{c.empId}</TableCell>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="hidden lg:table-cell text-muted-foreground">{c.email}</TableCell>
                    <TableCell className="hidden md:table-cell">{c.mobile}</TableCell>
                    <TableCell>{c.department}</TableCell>
                    <TableCell><span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary/10 px-2 text-xs font-semibold text-primary">{c.assigned}</span></TableCell>
                    <TableCell><StatusBadge status={c.status} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="icon" variant="ghost" title="View students" onClick={() => setViewStudents(c)}><Eye className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" title="Edit" onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Reset password"
                          onClick={() => {
                            const pw = store.resetEntityPassword(c.id, c.empId);
                            toast.success(`Password reset to ${pw}`);
                          }}
                        >
                          <KeyRound className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="icon" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete counselor?</AlertDialogTitle>
                              <AlertDialogDescription>{c.name} will be removed and unassigned from all students.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => {
                                  store.deleteCounselor(c.id);
                                  toast.success("Counselor deleted");
                                }}
                                className="bg-destructive text-destructive-foreground"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <CounselorFormDialog
        open={!!editing}
        counselor={editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSave={(patch) => {
          if (!editing) return;
          store.updateCounselor(editing.id, patch);
          toast.success("Counselor updated");
          setEditing(null);
        }}
      />

      <Dialog open={!!viewStudents} onOpenChange={(o) => !o && setViewStudents(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Students of {viewStudents?.name}</DialogTitle>
          </DialogHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {assignedStudents.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">No students assigned.</p>
            )}
            {assignedStudents.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg border border-border/60 p-3 text-sm">
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div className="font-mono text-xs text-muted-foreground">{s.hallTicket}</div>
                </div>
                <div className="text-xs text-muted-foreground">{s.department} · Y{s.year}{s.section}</div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewStudents(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AddCounselorDialog({ onAdd }: { onAdd: (c: Omit<Counselor, "id" | "assigned">) => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    empId: "", name: "", email: "", mobile: "", department: "CSE", status: "Active" as Counselor["status"],
  });
  const submit = () => {
    if (!form.empId || !form.name) return toast.error("Employee ID and name required");
    onAdd(form);
    toast.success("Counselor added. Default password = employee ID.");
    setForm({ empId: "", name: "", email: "", mobile: "", department: "CSE", status: "Active" });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="text-white" style={{ background: "var(--gradient-primary)" }}>
          <Plus className="mr-2 h-4 w-4" />Add Counselor
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add Counselor</DialogTitle></DialogHeader>
        <CounselorFields form={form} setForm={setForm} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} className="text-white" style={{ background: "var(--gradient-primary)" }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CounselorFormDialog({
  open, counselor, onOpenChange, onSave,
}: {
  open: boolean;
  counselor: Counselor | null;
  onOpenChange: (o: boolean) => void;
  onSave: (patch: Partial<Counselor>) => void;
}) {
  const [form, setForm] = useState({
    empId: "", name: "", email: "", mobile: "", department: "CSE", status: "Active" as Counselor["status"],
  });
  useEffect(() => {
    if (counselor) {
      setForm({
        empId: counselor.empId,
        name: counselor.name,
        email: counselor.email,
        mobile: counselor.mobile,
        department: counselor.department,
        status: counselor.status,
      });
    }
  }, [counselor]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit Counselor</DialogTitle></DialogHeader>
        <CounselorFields form={form} setForm={setForm} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={() => {
              if (!form.empId || !form.name) return toast.error("Employee ID and name required");
              onSave(form);
            }}
            className="text-white"
            style={{ background: "var(--gradient-primary)" }}
          >
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CounselorFields({
  form, setForm,
}: {
  form: { empId: string; name: string; email: string; mobile: string; department: string; status: Counselor["status"] };
  setForm: (f: typeof form) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="grid gap-1.5"><Label>Employee ID</Label><Input value={form.empId} onChange={(e) => setForm({ ...form, empId: e.target.value })} /></div>
      <div className="grid gap-1.5"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
      <div className="grid gap-1.5"><Label>Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
      <div className="grid gap-1.5"><Label>Mobile</Label><Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
      <div className="grid gap-1.5"><Label>Department</Label>
        <Select value={form.department} onValueChange={(v) => setForm({ ...form, department: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5"><Label>Status</Label>
        <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Counselor["status"] })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Active">Active</SelectItem>
            <SelectItem value="Inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

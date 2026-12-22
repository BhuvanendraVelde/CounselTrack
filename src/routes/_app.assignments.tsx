import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/admin/page-header";
import { DEPARTMENTS, YEARS, SECTIONS } from "@/lib/mock-data";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_app/assignments")({
  head: () => ({ meta: [
    { title: "Assignments – CounselTrack Admin" },
    { name: "description", content: "Assign students to counselors." },
    { property: "og:title", content: "Student–Counselor Assignments" },
    { property: "og:description", content: "Route counseling requests to the right counselor." },
  ] }),
  component: AssignmentsPage,
});

function AssignmentsPage() {
  const store = useStore();
  const [dept, setDept] = useState("all");
  const [year, setYear] = useState("all");
  const [section, setSection] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [counselor, setCounselor] = useState<string>("");
  const [page, setPage] = useState(1);
  const perPage = 15;

  const filtered = useMemo(() => store.students.filter((s) =>
    (dept === "all" || s.department === dept) &&
    (year === "all" || s.year === year) &&
    (section === "all" || s.section === section)
  ), [store.students, dept, year, section]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage));
  const shown = filtered.slice((page - 1) * perPage, page * perPage);

  const toggle = (id: string) => setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);
  const toggleAll = () => {
    const ids = shown.map((s) => s.id);
    const allSelected = ids.every((id) => selected.includes(id));
    setSelected(allSelected ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])]);
  };

  const assign = () => {
    if (!counselor) return toast.error("Select a counselor first");
    if (selected.length === 0) return toast.error("Select at least one student");
    store.assignCounselor(selected, counselor);
    store.addNotification({
      title: "Assignments updated",
      body: `${selected.length} students assigned to ${counselor}`,
      href: "/assignments",
    });
    toast.success(`Assigned ${selected.length} students to ${counselor}`);
    setSelected([]);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Student–Counselor Assignments" description="Filter students, select in bulk, and route to a counselor." />

      <Card className="shadow-[var(--shadow-card)]">
        <CardContent className="p-4 md:p-6">
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Filter value={dept} onChange={(v) => { setDept(v); setPage(1); }} label="Department" options={DEPARTMENTS} />
            <Filter value={year} onChange={(v) => { setYear(v); setPage(1); }} label="Year" options={YEARS} format={(y) => `Year ${y}`} />
            <Filter value={section} onChange={(v) => { setSection(v); setPage(1); }} label="Section" options={SECTIONS} format={(s) => `Section ${s}`} />
            <div className="grid gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Available Counselors</label>
              <Select value={counselor} onValueChange={setCounselor}>
                <SelectTrigger><SelectValue placeholder="Select counselor" /></SelectTrigger>
                <SelectContent>
                  {store.counselors.filter((c) => c.status === "Active").map((c) => (
                    <SelectItem key={c.id} value={c.name}>{c.name} · {c.department}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-3">
            <div className="text-sm">
              <span className="font-semibold text-primary">{selected.length}</span> selected of {filtered.length}
            </div>
            <Button onClick={assign} className="text-white" style={{ background: "var(--gradient-primary)" }}>
              <Link2 className="mr-2 h-4 w-4" />Assign Counselor
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border/60">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={shown.length > 0 && shown.every((s) => selected.includes(s.id))}
                      onCheckedChange={toggleAll}
                    />
                  </TableHead>
                  <TableHead>Hall Ticket</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Dept</TableHead>
                  <TableHead className="hidden sm:table-cell">Year</TableHead>
                  <TableHead className="hidden sm:table-cell">Sec</TableHead>
                  <TableHead>Assigned Counselor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((s) => (
                  <TableRow key={s.id} className={selected.includes(s.id) ? "bg-primary/5" : ""}>
                    <TableCell><Checkbox checked={selected.includes(s.id)} onCheckedChange={() => toggle(s.id)} /></TableCell>
                    <TableCell className="font-mono text-xs">{s.hallTicket}</TableCell>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>{s.department}</TableCell>
                    <TableCell className="hidden sm:table-cell">{s.year}</TableCell>
                    <TableCell className="hidden sm:table-cell">{s.section}</TableCell>
                    <TableCell className="text-xs">{s.counselor}</TableCell>
                  </TableRow>
                ))}
                {shown.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No students match filters.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">Showing {shown.length} of {filtered.length}</div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
              <div className="text-sm">Page {page} / {pageCount}</div>
              <Button variant="outline" size="sm" disabled={page === pageCount} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Filter({ value, onChange, label, options, format }: { value: string; onChange: (v: string) => void; label: string; options: string[]; format?: (v: string) => string }) {
  return (
    <div className="grid gap-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All</SelectItem>
          {options.map((o) => <SelectItem key={o} value={o}>{format ? format(o) : o}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

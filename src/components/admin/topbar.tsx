import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bell, Search, Settings } from "lucide-react";
import { toast } from "sonner";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList,
  BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { useStore } from "@/lib/store";

const titleMap: Record<string, string> = {
  "/": "Dashboard",
  "/students": "Students",
  "/counselors": "Counselors",
  "/assignments": "Assignments",
  "/attendance": "Attendance",
  "/appointments": "Appointments",
  "/records": "Counseling Records",
  "/reports": "Reports & Analytics",
  "/feedback": "Feedback",
  "/profile": "Profile",
};

export function Topbar() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const current = titleMap[pathname] ?? "Page";
  const navigate = useNavigate();
  const store = useStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");

  const unread = store.notifications.filter((n) => !n.read).length;
  const initials = store.profile.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "AD";

  const searchResults = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) {
      return {
        students: store.students.slice(0, 5),
        counselors: store.counselors.slice(0, 5),
        appointments: store.appointments.slice(0, 5),
      };
    }
    return {
      students: store.students
        .filter(
          (s) =>
            s.name.toLowerCase().includes(term) ||
            s.hallTicket.toLowerCase().includes(term),
        )
        .slice(0, 8),
      counselors: store.counselors
        .filter(
          (c) =>
            c.name.toLowerCase().includes(term) ||
            c.empId.toLowerCase().includes(term),
        )
        .slice(0, 8),
      appointments: store.appointments
        .filter(
          (a) =>
            a.id.toLowerCase().includes(term) ||
            a.student.toLowerCase().includes(term),
        )
        .slice(0, 8),
    };
  }, [q, store.students, store.counselors, store.appointments]);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/85 px-4 backdrop-blur-md md:px-6">
      <SidebarTrigger className="text-foreground" />
      <div className="hidden md:block">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild><Link to="/">{store.profile.role || "Admin"}</Link></BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-semibold">{current}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <div className="relative hidden sm:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search students, counselors..."
            className="h-9 w-56 cursor-pointer pl-9 md:w-72"
            readOnly
            onFocus={() => setSearchOpen(true)}
            onClick={() => setSearchOpen(true)}
          />
        </div>
        <Button variant="ghost" size="icon" className="sm:hidden" onClick={() => setSearchOpen(true)}>
          <Search className="h-5 w-5" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5" />
              {unread > 0 && (
                <Badge className="absolute -right-0.5 -top-0.5 h-4 min-w-4 rounded-full px-1 text-[10px]" variant="destructive">
                  {unread}
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Notifications</span>
              {unread > 0 && (
                <button
                  type="button"
                  className="text-xs font-normal text-primary hover:underline"
                  onClick={(e) => {
                    e.preventDefault();
                    store.markAllNotificationsRead();
                  }}
                >
                  Mark all read
                </button>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {store.notifications.length === 0 && (
              <div className="px-2 py-6 text-center text-sm text-muted-foreground">No notifications</div>
            )}
            {store.notifications.slice(0, 8).map((n) => (
              <DropdownMenuItem
                key={n.id}
                className="flex flex-col items-start gap-0.5 py-2"
                onClick={() => {
                  store.markNotificationRead(n.id);
                  if (n.href) navigate({ to: n.href });
                }}
              >
                <div className="flex w-full items-center gap-2">
                  <span className={`text-sm font-medium ${n.read ? "text-muted-foreground" : ""}`}>{n.title}</span>
                  {!n.read && <span className="ml-auto h-2 w-2 rounded-full bg-destructive" />}
                </div>
                <span className="text-xs text-muted-foreground">{n.body}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="flex items-center gap-2 rounded-full pl-1 pr-2 hover:bg-muted">
              <Avatar className="h-8 w-8">
                {store.profile.avatarDataUrl && <AvatarImage src={store.profile.avatarDataUrl} alt={store.profile.name} />}
                <AvatarFallback className="bg-primary text-primary-foreground font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <div className="hidden text-left text-xs leading-tight sm:block">
                <div className="font-semibold text-foreground">{store.profile.name.split(" ")[0]}</div>
                <div className="text-muted-foreground">{store.profile.role}</div>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link to="/profile">Profile</Link></DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/profile">
                <Settings className="mr-2 h-4 w-4" />Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => {
                toast.success("Signed out");
                store.signOut();
              }}
            >
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        <CommandInput
          placeholder="Search students, counselors, appointments..."
          value={q}
          onValueChange={setQ}
        />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Students">
            {searchResults.students.map((s) => (
              <CommandItem
                key={s.id}
                value={`${s.name} ${s.hallTicket}`}
                onSelect={() => {
                  setSearchOpen(false);
                  navigate({ to: "/students" });
                  toast.message(`${s.name} · ${s.hallTicket}`);
                }}
              >
                {s.name}
                <span className="ml-auto font-mono text-xs text-muted-foreground">{s.hallTicket}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Counselors">
            {searchResults.counselors.map((c) => (
              <CommandItem
                key={c.id}
                value={`${c.name} ${c.empId}`}
                onSelect={() => {
                  setSearchOpen(false);
                  navigate({ to: "/counselors" });
                  toast.message(`${c.name} · ${c.empId}`);
                }}
              >
                {c.name}
                <span className="ml-auto font-mono text-xs text-muted-foreground">{c.empId}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Appointments">
            {searchResults.appointments.map((a) => (
              <CommandItem
                key={a.id}
                value={`${a.student} ${a.date} ${a.time}`}
                onSelect={() => {
                  setSearchOpen(false);
                  navigate({ to: "/appointments" });
                  toast.message(`${a.student} · ${a.date} ${a.time}`);
                }}
              >
                {a.student}
                <span className="ml-auto text-xs text-muted-foreground">{a.date} {a.time}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </header>
  );
}

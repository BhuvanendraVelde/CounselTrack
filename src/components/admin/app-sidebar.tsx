import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Users, UserCog, Link2, CalendarCheck, ClipboardList,
  FileText, BarChart3, MessageSquare, UserCircle,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { useStore } from "@/lib/store";
import type { UserRole } from "@/lib/auth";

const navByRole: Record<UserRole, { title: string; url: string; icon: typeof LayoutDashboard }[]> = {
  admin: [
    { title: "Dashboard", url: "/", icon: LayoutDashboard },
    { title: "Students", url: "/students", icon: Users },
    { title: "Counselors", url: "/counselors", icon: UserCog },
    { title: "Assignments", url: "/assignments", icon: Link2 },
    { title: "Attendance", url: "/attendance", icon: ClipboardList },
    { title: "Appointments", url: "/appointments", icon: CalendarCheck },
    { title: "Counseling Records", url: "/records", icon: FileText },
    { title: "Reports", url: "/reports", icon: BarChart3 },
    { title: "Feedback", url: "/feedback", icon: MessageSquare },
    { title: "Profile", url: "/profile", icon: UserCircle },
  ],
  counselor: [
    { title: "Dashboard", url: "/", icon: LayoutDashboard },
    { title: "Assigned Students", url: "/students", icon: Users },
    { title: "Appointments", url: "/appointments", icon: CalendarCheck },
    { title: "Counseling Records", url: "/records", icon: FileText },
    { title: "Feedback", url: "/feedback", icon: MessageSquare },
    { title: "Profile", url: "/profile", icon: UserCircle },
  ],
  student: [
    { title: "Dashboard", url: "/", icon: LayoutDashboard },
    { title: "Appointments", url: "/appointments", icon: CalendarCheck },
    { title: "Counseling History", url: "/records", icon: FileText },
    { title: "Feedback", url: "/feedback", icon: MessageSquare },
    { title: "Profile", url: "/profile", icon: UserCircle },
  ],
};

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const store = useStore();
  const nav = navByRole[store.role] || navByRole.admin;
  const portal = store.role === "admin" ? "Admin Portal" : store.role === "counselor" ? "Counselor Portal" : "Student Portal";

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="border-b border-sidebar-border/60 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo.png"
            alt="CounselTrack"
            className="h-9 w-9 shrink-0 rounded-full object-cover shadow-lg"
          />
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-sidebar-foreground">CounselTrack</div>
              <div className="truncate text-[10px] uppercase tracking-wider text-sidebar-foreground/60">{portal}</div>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent className="px-2 py-3" style={{ background: "var(--gradient-sidebar)" }}>
        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel className="text-sidebar-foreground/50">Main Menu</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((item) => {
                const active = pathname === item.url;
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground data-[active=true]:shadow-md"
                    >
                      <Link to={item.url}>
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span className="font-medium">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

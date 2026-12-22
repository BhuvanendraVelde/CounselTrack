import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { AppSidebar } from "@/components/admin/app-sidebar";
import { Topbar } from "@/components/admin/topbar";
import { StoreProvider } from "@/lib/store";
import { canAccessPath, getRole } from "@/lib/auth";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (r) => r.location.pathname });

  useEffect(() => {
    const token = localStorage.getItem("ct_token");
    if (!token) {
      navigate({ to: "/login" });
      return;
    }
    try {
      if (!canAccessPath(getRole(), pathname)) navigate({ to: "/" });
    } catch {
      /* ignore */
    }
  }, [navigate, pathname]);

  return (
    <StoreProvider>
      <SidebarProvider>
        <div className="flex min-h-screen w-full bg-muted/30">
          <AppSidebar />
          <SidebarInset className="flex min-w-0 flex-1 flex-col">
            <Topbar />
            <main className="flex-1 p-4 md:p-6 lg:p-8">
              <Outlet />
            </main>
          </SidebarInset>
        </div>
        <Toaster richColors position="top-right" />
      </SidebarProvider>
    </StoreProvider>
  );
}

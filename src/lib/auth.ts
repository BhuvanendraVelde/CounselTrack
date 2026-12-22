export type UserRole = "admin" | "counselor" | "student";

export interface AuthUser {
  id: string;
  name: string;
  role: UserRole;
  isFirstLogin?: boolean;
  email?: string;
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("ct_user");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (!parsed?.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getRole(): UserRole {
  return getStoredUser()?.role || "admin";
}

export function roleLabel(role: UserRole) {
  if (role === "admin") return "Admin";
  if (role === "counselor") return "Counselor";
  return "Student";
}

export const ADMIN_ONLY_PATHS = ["/counselors", "/assignments", "/attendance", "/reports"];
export const STAFF_PATHS = ["/students"];

export function canAccessPath(role: UserRole, pathname: string) {
  if (ADMIN_ONLY_PATHS.includes(pathname) && role !== "admin") return false;
  if (STAFF_PATHS.includes(pathname) && role === "student") return false;
  return true;
}

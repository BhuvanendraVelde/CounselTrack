import axios from "axios";

export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const api = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("ct_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (typeof window !== "undefined" && err?.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== "/login" && path !== "/change-password") {
        localStorage.removeItem("ct_token");
        localStorage.removeItem("ct_user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  },
);

export function getErrorMessage(err: unknown, fallback = "Something went wrong") {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || fallback;
}

export function unwrap<T = unknown>(res: { data: { data?: T } & T }): T {
  const body = res.data as { data?: T } & T;
  return (body.data !== undefined ? body.data : body) as T;
}

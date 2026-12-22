import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/change-password")({
  head: () => ({ meta: [{ title: "CounselTrack" }] }),
  component: ChangePasswordRedirect,
});

function ChangePasswordRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate({ to: "/" });
  }, [navigate]);
  return null;
}

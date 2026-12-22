import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, LogOut, KeyRound, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { PageHeader } from "@/components/admin/page-header";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_app/profile")({
  head: () => ({ meta: [
    { title: "Profile – CounselTrack Admin" },
    { name: "description", content: "Manage your admin profile and account settings." },
    { property: "og:title", content: "Admin Profile" },
    { property: "og:description", content: "Update your profile and change password." },
  ] }),
  component: ProfilePage,
});

function ProfilePage() {
  const store = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(store.profile.name);
  const [email, setEmail] = useState(store.profile.email);
  const [phone, setPhone] = useState(store.profile.phone);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");

  const initials = store.profile.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "AD";

  const onAvatar = (file: File) => {
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file");
    if (file.size > 2_000_000) return toast.error("Image must be under 2MB");
    const reader = new FileReader();
    reader.onload = () => {
      store.updateProfile({ avatarDataUrl: String(reader.result) });
      toast.success("Profile picture updated");
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = () => {
    if (!name.trim() || !email.trim()) return toast.error("Name and email required");
    store.updateProfile({ name: name.trim(), email: email.trim(), phone: phone.trim() });
    toast.success("Profile updated");
  };

  const updatePassword = () => {
    if (!currentPw || !newPw || !confirmPw) return toast.error("Fill all password fields");
    if (newPw !== confirmPw) return toast.error("New passwords do not match");
    const result = store.changePassword(currentPw, newPw);
    if (!result.ok) return toast.error(result.error ?? "Could not update password");
    toast.success("Password updated");
    setCurrentPw("");
    setNewPw("");
    setConfirmPw("");
  };

  return (
    <div className="space-y-6">
      <PageHeader title="My Profile" description="Personal information and account security." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="shadow-[var(--shadow-card)]">
          <CardContent className="flex flex-col items-center p-6">
            <div className="relative">
              <Avatar className="h-28 w-28 border-4 border-primary/20">
                {store.profile.avatarDataUrl && <AvatarImage src={store.profile.avatarDataUrl} alt={store.profile.name} />}
                <AvatarFallback className="text-3xl font-bold text-primary-foreground" style={{ background: "var(--gradient-primary)" }}>
                  {initials}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                className="absolute bottom-0 right-0 grid h-9 w-9 place-items-center rounded-full border-4 border-background bg-primary text-primary-foreground shadow-md"
                onClick={() => fileRef.current?.click()}
              >
                <Camera className="h-4 w-4" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onAvatar(f);
                  e.target.value = "";
                }}
              />
            </div>
            <div className="mt-4 text-center">
              <div className="text-lg font-bold">{store.profile.name}</div>
              <div className="text-sm text-muted-foreground">{store.profile.role}</div>
              <div className="mt-1 text-xs text-muted-foreground">{store.profile.email}</div>
            </div>
            <Button
              variant="outline"
              className="mt-6 w-full text-destructive hover:text-destructive"
              onClick={() => {
                toast.success("Signed out");
                store.signOut();
              }}
            >
              <LogOut className="mr-2 h-4 w-4" />Sign Out
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card className="shadow-[var(--shadow-card)]">
            <CardHeader><CardTitle className="text-base">Personal Information</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5"><Label>Full Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div className="grid gap-1.5"><Label>Email</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div className="grid gap-1.5"><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              <div className="grid gap-1.5"><Label>Role</Label><Input value={store.profile.role} disabled /></div>
              {store.profile.hallTicket && (
                <div className="grid gap-1.5"><Label>Hall Ticket</Label><Input value={store.profile.hallTicket} disabled /></div>
              )}
              {store.profile.empId && (
                <div className="grid gap-1.5"><Label>Employee ID</Label><Input value={store.profile.empId} disabled /></div>
              )}
              {store.profile.department && (
                <div className="grid gap-1.5"><Label>Department</Label><Input value={store.profile.department} disabled /></div>
              )}
              {store.profile.counselor && (
                <div className="grid gap-1.5"><Label>Assigned Counselor</Label><Input value={store.profile.counselor} disabled /></div>
              )}
              {store.profile.attendance != null && (
                <div className="grid gap-1.5"><Label>Attendance</Label><Input value={`${store.profile.attendance}%`} disabled /></div>
              )}
              <div className="sm:col-span-2">
                <Button onClick={saveProfile} className="text-white" style={{ background: "var(--gradient-primary)" }}>
                  <Save className="mr-2 h-4 w-4" />Save Changes
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-[var(--shadow-card)]">
            <CardHeader><CardTitle className="text-base">Change Password</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="grid gap-1.5"><Label>Current</Label><Input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} placeholder="admin123" /></div>
              <div className="grid gap-1.5"><Label>New</Label><Input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} /></div>
              <div className="grid gap-1.5"><Label>Confirm</Label><Input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} /></div>
              <div className="sm:col-span-3">
                <Button variant="outline" onClick={updatePassword}>
                  <KeyRound className="mr-2 h-4 w-4" />Update Password
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

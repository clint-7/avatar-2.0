"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, KeyRound, Loader2, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import type { Profile, ProfileSettings, XpEntry } from "@/lib/types";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client";
import { formatDate, slugifyUsername } from "@/lib/utils";

const PRIVACY_OPTIONS: { key: keyof ProfileSettings; label: string; description: string }[] = [
  { key: "is_public", label: "Public profile", description: "Let anyone view your profile, skills and approved achievements." },
  { key: "show_achievements", label: "Show achievements on profile", description: "Display your approved achievements on your public page." },
  { key: "show_skills", label: "Show skills", description: "Display your skill levels on your public page." },
  { key: "show_country", label: "Show country", description: "Display your country on your profile and on leaderboards." },
  { key: "show_region", label: "Show state / region", description: "Display your region on your profile and on regional leaderboards." },
  { key: "allow_follows", label: "Allow new followers", description: "Other people can follow your progress." },
  { key: "allow_comments", label: "Allow comments", description: "People can comment on your approved achievements." },
  { key: "email_notifications", label: "Product updates", description: "Reserved for future email summaries. In-app notifications always work." },
];

export function SettingsPanel({
  profile,
  settings: initialSettings,
  ledger,
  mode,
}: {
  profile: Profile;
  settings: ProfileSettings;
  ledger: XpEntry[];
  mode: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [settings, setSettings] = useState(initialSettings);
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [country, setCountry] = useState(profile.country ?? "");
  const [region, setRegion] = useState(profile.region ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [avatarPending, setAvatarPending] = useState(false);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      if (username !== profile.username) {
        const check = await apiFetch<{ available: boolean; reason: string | null }>(`/api/users/check-username?u=${encodeURIComponent(slugifyUsername(username))}`);
        if (!check.available) throw new Error(check.reason ?? "Username is not available.");
      }
      await apiFetch("/api/profile", {
        method: "PATCH",
        json: {
          username: slugifyUsername(username),
          display_name: displayName,
          bio,
          country: country.trim() || null,
          region: region.trim() || null,
        },
      });
      toast.success("Profile updated.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function uploadAvatar(file: File | null) {
    if (!file) return;
    setAvatarPending(true);
    try {
      const form = new FormData();
      form.append("file", file);
      await apiFetch("/api/profile/avatar", { form });
      toast.success("Avatar updated.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the avatar.");
    } finally {
      setAvatarPending(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function toggleSetting(key: keyof ProfileSettings, value: boolean) {
    const prev = settings;
    setSettings({ ...settings, [key]: value });
    try {
      await apiFetch("/api/profile/settings", { method: "PATCH", json: { [key]: value } });
      router.refresh();
    } catch (error) {
      setSettings(prev);
      toast.error(error instanceof Error ? error.message : "Could not update the setting.");
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      await apiFetch("/api/auth/change-password", { json: { password } });
      toast.success("Password updated.");
      setPassword("");
      setConfirm("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change the password.");
    } finally {
      setChangingPassword(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await apiFetch("/api/account", { method: "DELETE", json: { confirm: deleteText } });
      toast.success("Account deleted.");
      window.location.href = "/";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the account.");
      setDeleting(false);
    }
  }

  return (
    <Tabs defaultValue="profile" className="space-y-4">
      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-auto">
        <TabsTrigger value="profile">Profile</TabsTrigger>
        <TabsTrigger value="privacy">Privacy</TabsTrigger>
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="ledger">XP ledger</TabsTrigger>
      </TabsList>

      <TabsContent value="profile">
        <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile image</CardTitle>
              <CardDescription>JPG, PNG or WebP. Maximum 2 MB. Publicly visible.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4">
              <UserAvatar name={profile.display_name} src={profile.avatar_url} className="h-24 w-24 text-2xl" />
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void uploadAvatar(e.target.files?.[0] ?? null)}
              />
              <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={avatarPending}>
                {avatarPending ? <Loader2 className="animate-spin" /> : <Upload />} Upload image
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Your profile: <span className="text-violetx-200">@{profile.username}</span>
                <br />
                Level {profile.level} · {profile.total_xp.toLocaleString()} XP
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Public profile details</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveProfile} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="username">Username</Label>
                    <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} maxLength={24} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="displayName">Display name</Label>
                    <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} required />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bio">Bio</Label>
                  <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={400} />
                  <p className="text-right text-[11px] text-muted-foreground">{bio.length}/400</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="country">Country</Label>
                    <Input id="country" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={60} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="region">State / region</Label>
                    <Input id="region" value={region} onChange={(e) => setRegion(e.target.value)} maxLength={60} />
                  </div>
                </div>
                <Button type="submit" disabled={savingProfile}>
                  {savingProfile ? <Loader2 className="animate-spin" /> : <Save />} Save profile
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      <TabsContent value="privacy">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Privacy &amp; visibility</CardTitle>
            <CardDescription>Private evidence documents are never shown publicly, regardless of these settings.</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-white/[0.05]">
            {PRIVACY_OPTIONS.map((opt) => (
              <div key={opt.key} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium">{opt.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{opt.description}</p>
                </div>
                <Switch
                  checked={Boolean(settings[opt.key])}
                  onCheckedChange={(checked) => void toggleSetting(opt.key, checked)}
                  aria-label={opt.label}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="account" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Password</CardTitle>
            <CardDescription>Use at least 10 characters with a letter and a number.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={changePassword} className="space-y-4 sm:max-w-md">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm password</Label>
                <Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              </div>
              <Button type="submit" variant="secondary" disabled={changingPassword || password.length < 10}>
                {changingPassword ? <Loader2 className="animate-spin" /> : <KeyRound />} Update password
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Your data</CardTitle>
            <CardDescription>Export everything Ascend stores about your account, or delete the account permanently.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Button asChild variant="secondary">
              <a href="/api/account/export" download>
                <Download /> Export my data (JSON)
              </a>
            </Button>
            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
              <DialogTrigger asChild>
                <Button variant="destructive">
                  <Trash2 /> Delete account
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete your account permanently?</DialogTitle>
                  <DialogDescription>
                    This removes your profile, achievements, evidence files, XP ledger and social activity. It cannot be undone.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-1.5">
                  <Label htmlFor="delete-confirm">Type DELETE to confirm</Label>
                  <Input id="delete-confirm" value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder="DELETE" />
                </div>
                <DialogFooter>
                  <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant="destructive" disabled={deleteText !== "DELETE" || deleting} onClick={() => void deleteAccount()}>
                    {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />} Delete forever
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <p className="w-full text-xs text-muted-foreground">
              Storage mode: <span className="font-medium text-foreground/80">{mode === "supabase" ? "Supabase (Postgres + Storage)" : "Local development store (.data folder)"}</span>
            </p>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="ledger">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">XP ledger</CardTitle>
            <CardDescription>Append-only record of every XP change. Entries cannot be edited or removed.</CardDescription>
          </CardHeader>
          <CardContent>
            {ledger.length === 0 ? (
              <p className="text-sm text-muted-foreground">No XP entries yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="pb-2 pr-4">Date</th>
                      <th className="pb-2 pr-4">Entry</th>
                      <th className="pb-2 pr-4">Kind</th>
                      <th className="pb-2 text-right">XP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((entry) => (
                      <tr key={entry.id} className="border-t border-white/[0.05]">
                        <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-muted-foreground">{formatDate(entry.created_at)}</td>
                        <td className="py-2.5 pr-4">{entry.description}</td>
                        <td className="py-2.5 pr-4 text-xs capitalize text-muted-foreground">
                          {entry.kind.replace("_", " ")}
                          {entry.verified ? " · verified" : ""}
                        </td>
                        <td className={`py-2.5 text-right font-semibold ${entry.amount >= 0 ? "text-violetx-200" : "text-rose-300"}`}>
                          {entry.amount >= 0 ? "+" : ""}
                          {entry.amount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}

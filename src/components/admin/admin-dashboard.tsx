"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BadgeCheck,
  CheckCircle2,
  FileWarning,
  Flag,
  Loader2,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  Sliders,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { AdminStats, AdminUserRow, PublicFigureClaim } from "@/lib/data/store-types";
import type { AchievementType, AuditLog, Category, LevelThreshold, Report, Role } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectInput } from "@/components/ui/select-input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/client";
import { buildLevelThresholds } from "@/lib/xp-client";
import { formatDateTime, formatNumber, timeAgo } from "@/lib/utils";

function OverviewTab({ stats }: { stats: AdminStats | null }) {
  if (!stats) return <Loading />;
  const cards = [
    { label: "Total users", value: formatNumber(stats.totalUsers), hint: `+${stats.newUsers7d} in the last 7 days`, icon: Users },
    { label: "Achievements", value: formatNumber(stats.totalAchievements), hint: `${stats.approved} approved · ${stats.rejected} not approved`, icon: Activity },
    { label: "Waiting for review", value: formatNumber(stats.pendingReview), hint: "Submitted, under review or awaiting evidence", icon: ShieldAlert },
    { label: "Verified XP awarded", value: formatNumber(stats.verifiedXpTotal), hint: `${formatNumber(stats.xpAwardedTotal)} lifetime XP in ledger`, icon: CheckCircle2 },
    { label: "Open reports", value: formatNumber(stats.openReports), hint: `${stats.missionsCompleted} missions logged`, icon: Flag },
    { label: "Pending figure claims", value: formatNumber(stats.pendingClaims), hint: `${stats.evidenceFiles} private evidence files`, icon: BadgeCheck },
  ];
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="surface p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{c.label}</p>
                <p className="mt-2 font-display text-2xl font-bold">{c.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{c.hint}</p>
              </div>
              <c.icon className="h-5 w-5 text-violetx-300" />
            </div>
          </div>
        ))}
      </div>
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-sm font-semibold">Achievement review queue</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Review evidence, score the five dimensions and approve, reject or request more evidence.</p>
        </div>
        <Button asChild>
          <Link href="/admin/review">Open review queue</Link>
        </Button>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="flex items-center justify-center gap-2 py-14 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> Loading…
    </div>
  );
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------
function UsersTab() {
  const [users, setUsers] = useState<AdminUserRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adjustId, setAdjustId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const load = useCallback(async (q = "") => {
    try {
      const res = await apiFetch<{ users: AdminUserRow[] }>(`/api/admin/users?q=${encodeURIComponent(q)}`);
      setUsers(res.users);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load users.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function changeRole(userId: string, role: Role) {
    setBusyId(userId);
    try {
      await apiFetch("/api/admin/users/role", { json: { user_id: userId, role } });
      toast.success("Role updated.");
      await load(query);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change the role.");
    } finally {
      setBusyId(null);
    }
  }

  async function adjustXp(user: AdminUserRow) {
    const value = Number(amount);
    if (!Number.isInteger(value) || value === 0) {
      toast.error("Enter a non-zero whole number.");
      return;
    }
    if (reason.trim().length < 5) {
      toast.error("Give a reason of at least 5 characters.");
      return;
    }
    setBusyId(user.id);
    try {
      const res = await apiFetch<{ duplicate: boolean; awarded: boolean; newLevel: number; profile: { total_xp: number } }>("/api/admin/xp-adjust", {
        json: { user_id: user.id, amount: value, reason: reason.trim(), idempotency_key: crypto.randomUUID() },
      });
      toast.success(
        res.duplicate
          ? "This adjustment was already recorded (idempotent)."
          : `Adjusted ${user.username}: ${value > 0 ? "+" : ""}${value} XP. Now level ${res.newLevel}, ${formatNumber(res.profile.total_xp)} XP.`,
      );
      setAdjustId(null);
      setAmount("");
      setReason("");
      await load(query);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not adjust XP.");
    } finally {
      setBusyId(null);
    }
  }

  if (!users) return <Loading />;

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void load(query);
        }}
      >
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search username or display name" className="pl-9" />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr className="border-b border-white/[0.05]">
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Level</th>
              <th className="px-4 py-3 text-right">Verified XP</th>
              <th className="px-4 py-3 text-right">Achievements</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-white/[0.04] align-top">
                <td className="px-4 py-3">
                  <Link href={`/@${u.username}`} className="font-medium hover:text-violetx-200">
                    {u.display_name}
                  </Link>
                  <div className="text-xs text-muted-foreground">@{u.username}{u.is_demo ? " · demo" : ""}</div>
                </td>
                <td className="px-4 py-3">
                  <SelectInput
                    className="h-9 w-[130px]"
                    value={u.role}
                    disabled={busyId === u.id}
                    onChange={(e) => void changeRole(u.id, e.target.value as Role)}
                    aria-label={`Role for ${u.username}`}
                  >
                    <option value="user">user</option>
                    <option value="reviewer">reviewer</option>
                    <option value="moderator">moderator</option>
                    <option value="admin">admin</option>
                  </SelectInput>
                </td>
                <td className="px-4 py-3 text-right">{u.level}</td>
                <td className="px-4 py-3 text-right text-violetx-200">{formatNumber(u.verified_xp)}</td>
                <td className="px-4 py-3 text-right">{u.achievementsCount}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{timeAgo(u.created_at)}</td>
                <td className="px-4 py-3 text-right">
                  {adjustId === u.id ? (
                    <div className="ml-auto w-[280px] space-y-2 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-left">
                      <div className="space-y-1">
                        <Label htmlFor={`amount-${u.id}`}>XP amount (negative allowed)</Label>
                        <Input id={`amount-${u.id}`} type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 50 or -20" />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`reason-${u.id}`}>Reason (audited)</Label>
                        <Input id={`reason-${u.id}`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this adjustment needed?" />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setAdjustId(null)}>
                          Cancel
                        </Button>
                        <Button size="sm" disabled={busyId === u.id} onClick={() => void adjustXp(u)}>
                          {busyId === u.id ? <Loader2 className="animate-spin" /> : <Sliders />} Apply
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setAdjustId(u.id)}>
                      <Sliders /> Adjust XP
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        XP adjustments are written to the immutable ledger with an idempotency key and an audit log entry. You cannot change your own role.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Reports / moderation
// ---------------------------------------------------------------------------
function ReportsTab() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [hideContent, setHideContent] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ reports: Report[] }>("/api/admin/reports");
      setReports(res.reports);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load reports.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function resolve(id: string, status: "resolved" | "dismissed") {
    const note = (notes[id] ?? "").trim();
    if (note.length < 3) {
      toast.error("Add a resolution note first.");
      return;
    }
    setBusyId(id);
    try {
      await apiFetch(`/api/admin/reports/${id}/resolve`, {
        json: { status, resolution_note: note, hide_content: Boolean(hideContent[id]) },
      });
      toast.success(status === "resolved" ? "Report resolved." : "Report dismissed.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resolve the report.");
    } finally {
      setBusyId(null);
    }
  }

  if (!reports) return <Loading />;
  if (reports.length === 0) {
    return (
      <div className="surface flex flex-col items-center gap-2 px-6 py-12 text-center">
        <Flag className="h-6 w-6 text-violetx-300" />
        <p className="text-sm font-medium">No reports</p>
        <p className="text-xs text-muted-foreground">Reports from users will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {reports.map((r) => (
        <Card key={r.id}>
          <CardContent className="space-y-3 pt-5 sm:pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={r.status === "open" ? "warning" : r.status === "resolved" ? "success" : "secondary"}>{r.status}</Badge>
                <Badge variant="secondary">{r.target_type}</Badge>
                <Badge variant="danger">{r.reason.replace("_", " ")}</Badge>
              </div>
              <span className="text-xs text-muted-foreground">{formatDateTime(r.created_at)}</span>
            </div>
            <p className="text-sm text-muted-foreground">{r.details || "No extra details provided."}</p>
            <p className="text-xs text-muted-foreground">
              Target:{" "}
              {r.target_type === "achievement" ? (
                <Link href={`/achievements/${r.target_id}`} className="text-violetx-300 hover:underline">
                  achievement {r.target_id}
                </Link>
              ) : (
                <span className="font-mono">{r.target_id}</span>
              )}
            </p>
            {r.status === "open" ? (
              <div className="space-y-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <Textarea value={notes[r.id] ?? ""} onChange={(e) => setNotes((p) => ({ ...p, [r.id]: e.target.value }))} placeholder="Resolution note (audited)…" className="min-h-[70px]" maxLength={500} />
                {(r.target_type === "comment" || r.target_type === "achievement") ? (
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch checked={Boolean(hideContent[r.id])} onCheckedChange={(v) => setHideContent((p) => ({ ...p, [r.id]: v }))} />
                    Hide the reported {r.target_type} from public view
                  </label>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={busyId === r.id} onClick={() => void resolve(r.id, "resolved")}>
                    {busyId === r.id ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Resolve
                  </Button>
                  <Button size="sm" variant="secondary" disabled={busyId === r.id} onClick={() => void resolve(r.id, "dismissed")}>
                    <XCircle /> Dismiss
                  </Button>
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-muted-foreground">
                {r.resolution_note ?? "No note."} · updated {timeAgo(r.updated_at)}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Public figure claims
// ---------------------------------------------------------------------------
function ClaimsTab() {
  const [claims, setClaims] = useState<(PublicFigureClaim & { figure_name: string; figure_slug: string })[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ claims: (PublicFigureClaim & { figure_name: string; figure_slug: string })[] }>("/api/admin/claims");
      setClaims(res.claims);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load claims.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, decision: "approved" | "rejected") {
    const note = (notes[id] ?? "").trim();
    if (note.length < 5) {
      toast.error("Add a verification note of at least 5 characters.");
      return;
    }
    setBusyId(id);
    try {
      await apiFetch(`/api/admin/claims/${id}/resolve`, { json: { decision, note } });
      toast.success(decision === "approved" ? "Claim approved. Identity verification is still a manual step." : "Claim rejected.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resolve the claim.");
    } finally {
      setBusyId(null);
    }
  }

  if (!claims) return <Loading />;
  if (claims.length === 0) {
    return (
      <div className="surface flex flex-col items-center gap-2 px-6 py-12 text-center">
        <BadgeCheck className="h-6 w-6 text-violetx-300" />
        <p className="text-sm font-medium">No claims yet</p>
        <p className="text-xs text-muted-foreground">Claims for public figure profiles will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {claims.map((c) => (
        <Card key={c.id}>
          <CardContent className="space-y-3 pt-5 sm:pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/famous/${c.figure_slug}`} className="font-display text-base font-semibold hover:text-violetx-200">
                  {c.figure_name}
                </Link>
                <Badge variant={c.status === "pending" ? "warning" : c.status === "approved" ? "success" : "danger"}>{c.status}</Badge>
              </div>
              <span className="text-xs text-muted-foreground">{formatDateTime(c.created_at)}</span>
            </div>
            <p className="text-sm text-muted-foreground">{c.claim_note}</p>
            <a href={c.official_url} target="_blank" rel="noopener noreferrer nofollow" className="block truncate text-xs text-violetx-300 hover:underline">
              {c.official_url}
            </a>
            {c.status === "pending" ? (
              <div className="space-y-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <Textarea value={notes[c.id] ?? ""} onChange={(e) => setNotes((p) => ({ ...p, [c.id]: e.target.value }))} placeholder="Verification note (what did you check?)" maxLength={500} className="min-h-[70px]" />
                <div className="flex gap-2">
                  <Button size="sm" disabled={busyId === c.id} onClick={() => void decide(c.id, "approved")}>
                    {busyId === c.id ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Approve claim
                  </Button>
                  <Button size="sm" variant="destructive" disabled={busyId === c.id} onClick={() => void decide(c.id, "rejected")}>
                    <XCircle /> Reject
                  </Button>
                </div>
              </div>
            ) : c.review_note ? (
              <p className="text-xs text-muted-foreground">Review note: {c.review_note}</p>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Catalog: achievement types + level curve
// ---------------------------------------------------------------------------
const ANCHOR_LEVELS = [1, 2, 3, 5, 10, 20, 30, 50, 75, 100];

function CatalogTab() {
  const [types, setTypes] = useState<AchievementType[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [thresholds, setThresholds] = useState<LevelThreshold[]>([]);
  const [draft, setDraft] = useState<Record<string, { base_xp: string; active: boolean }>>({});
  const [anchorXp, setAnchorXp] = useState<string[]>(ANCHOR_LEVELS.map(() => ""));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingCurve, setSavingCurve] = useState(false);

  useEffect(() => {
    apiFetch<{ types: AchievementType[]; categories: Category[]; thresholds: LevelThreshold[] }>("/api/admin/types")
      .then((res) => {
        setTypes(res.types);
        setCategories(res.categories);
        setThresholds(res.thresholds);
        const d: Record<string, { base_xp: string; active: boolean }> = {};
        for (const t of res.types) d[t.id] = { base_xp: String(t.base_xp), active: t.active };
        setDraft(d);
        setAnchorXp(ANCHOR_LEVELS.map((l) => String(res.thresholds.find((t) => t.level === l)?.xp_required ?? 0)));
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Could not load the catalog."));
  }, []);

  async function saveType(id: string) {
    const d = draft[id];
    if (!d) return;
    const base = Number(d.base_xp);
    if (!Number.isInteger(base) || base < 0 || base > 20000) {
      toast.error("Base XP must be a whole number between 0 and 20000.");
      return;
    }
    setBusyId(id);
    try {
      await apiFetch("/api/admin/types", { method: "PATCH", json: { id, base_xp: base, active: d.active } });
      toast.success("Achievement type updated. New approvals use the new value.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the type.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveCurve() {
    const anchors = anchorXp.map((v, i) => [ANCHOR_LEVELS[i], Number(v)] as [number, number]);
    if (anchors.some(([, xp]) => !Number.isFinite(xp) || xp < 0)) {
      toast.error("Every anchor needs a non-negative number.");
      return;
    }
    const table = buildLevelThresholds(anchors);
    setSavingCurve(true);
    try {
      const res = await apiFetch<{ thresholds: LevelThreshold[] }>("/api/admin/thresholds", { json: { entries: table } });
      setThresholds(res.thresholds);
      toast.success("Level curve updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the level curve.");
    } finally {
      setSavingCurve(false);
    }
  }

  if (!types) return <Loading />;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings2 className="h-4 w-4 text-violetx-300" /> Achievement types &amp; base XP
          </CardTitle>
          <CardDescription>
            Final XP = round(base XP × weighted score ÷ 100). Changes apply to future approvals only; existing ledger entries never change.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr className="border-b border-white/[0.05]">
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Base XP</th>
                <th className="px-3 py-2.5">Active</th>
                <th className="px-3 py-2.5 text-right">Save</th>
              </tr>
            </thead>
            <tbody>
              {types.map((t) => (
                <tr key={t.id} className="border-b border-white/[0.04]">
                  <td className="px-3 py-2.5 font-medium">{t.name}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{categories.find((c) => c.id === t.category_id)?.name ?? "—"}</td>
                  <td className="px-3 py-2.5">
                    <Input
                      type="number"
                      min={0}
                      max={20000}
                      className="h-9 w-28"
                      value={draft[t.id]?.base_xp ?? ""}
                      onChange={(e) => setDraft((p) => ({ ...p, [t.id]: { base_xp: e.target.value, active: p[t.id]?.active ?? t.active } }))}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <Switch
                      checked={draft[t.id]?.active ?? t.active}
                      onCheckedChange={(v) => setDraft((p) => ({ ...p, [t.id]: { base_xp: p[t.id]?.base_xp ?? String(t.base_xp), active: v } }))}
                      aria-label={`Active: ${t.name}`}
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Button size="sm" variant="secondary" disabled={busyId === t.id} onClick={() => void saveType(t.id)}>
                      {busyId === t.id ? <Loader2 className="animate-spin" /> : "Save"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sliders className="h-4 w-4 text-violetx-300" /> Level curve anchors (1–100)
          </CardTitle>
          <CardDescription>
            Set XP thresholds for the anchor levels. Levels between anchors are interpolated automatically and the curve is always strictly increasing.
            {thresholds.length === 100 ? ` Current level 100 threshold: ${formatNumber(thresholds[99]?.xp_required ?? 0)} XP.` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {ANCHOR_LEVELS.map((level, i) => (
              <div key={level} className="space-y-1">
                <Label htmlFor={`anchor-${level}`}>Level {level}</Label>
                <Input
                  id={`anchor-${level}`}
                  type="number"
                  min={0}
                  disabled={level === 1}
                  value={anchorXp[i] ?? ""}
                  onChange={(e) => setAnchorXp((p) => p.map((v, idx) => (idx === i ? e.target.value : v)))}
                  className="h-9"
                />
              </div>
            ))}
          </div>
          <Button onClick={() => void saveCurve()} disabled={savingCurve}>
            {savingCurve ? <Loader2 className="animate-spin" /> : <Sliders />} Save level curve
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Leaderboard snapshots + audit
// ---------------------------------------------------------------------------
function AuditTab() {
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [snapBusy, setSnapBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ logs: AuditLog[] }>("/api/admin/audit");
      setLogs(res.logs);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load audit logs.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function snapshot() {
    setSnapBusy(true);
    try {
      const res = await apiFetch<{ rows: number }>("/api/admin/leaderboard/snapshot", { method: "POST" });
      toast.success(`Saved a global leaderboard snapshot with ${res.rows} rows.`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save a snapshot.");
    } finally {
      setSnapBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-sm font-semibold">Leaderboard monitoring</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Save a point-in-time snapshot of the verified-XP global leaderboard.</p>
        </div>
        <Button variant="secondary" onClick={() => void snapshot()} disabled={snapBusy}>
          {snapBusy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Save snapshot
        </Button>
      </div>

      {!logs ? (
        <Loading />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr className="border-b border-white/[0.05]">
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-white/[0.04] align-top">
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground">{formatDateTime(l.created_at)}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-violetx-200">{l.action}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">
                    {l.target_type} · {l.target_id.slice(0, 12)}
                  </td>
                  <td className="max-w-md break-words px-4 py-2.5 font-mono text-[11px] text-muted-foreground">{JSON.stringify(l.metadata)}</td>
                </tr>
              ))}
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    No audit entries yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------
export function AdminDashboard({ role }: { role: "admin" | "reviewer" | "moderator" }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [tab, setTab] = useState("overview");

  const canAdmin = role === "admin";
  const canModerate = role === "admin" || role === "moderator";

  useEffect(() => {
    apiFetch<{ stats: AdminStats }>("/api/admin/stats")
      .then((res) => setStats(res.stats))
      .catch(() => null);
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Admin · {role}</p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Operations dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Review achievements, manage users, moderate content and tune the progression system. Every privileged action is audited.</p>
        </div>
        <Button asChild variant="secondary">
          <Link href="/admin/review">
            <FileWarning /> Review queue
          </Link>
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {canModerate ? <TabsTrigger value="reports">Reports</TabsTrigger> : null}
          {canAdmin ? <TabsTrigger value="users">Users</TabsTrigger> : null}
          {canAdmin ? <TabsTrigger value="claims">Figure claims</TabsTrigger> : null}
          {canAdmin ? <TabsTrigger value="catalog">XP &amp; levels</TabsTrigger> : null}
          {canAdmin ? <TabsTrigger value="audit">Audit</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="overview">
          <OverviewTab stats={stats} />
        </TabsContent>
        {canModerate ? (
          <TabsContent value="reports">
            <ReportsTab />
          </TabsContent>
        ) : null}
        {canAdmin ? (
          <TabsContent value="users">
            <UsersTab />
          </TabsContent>
        ) : null}
        {canAdmin ? (
          <TabsContent value="claims">
            <ClaimsTab />
          </TabsContent>
        ) : null}
        {canAdmin ? (
          <TabsContent value="catalog">
            <CatalogTab />
          </TabsContent>
        ) : null}
        {canAdmin ? (
          <TabsContent value="audit">
            <AuditTab />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

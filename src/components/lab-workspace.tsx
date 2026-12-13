"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Database,
  Info,
  Loader2,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import type { VerifiedSession } from "@/lib/auth/server";
import type {
  AccountTestEvent,
  AccountTestEventStatus,
  AccountTestProfile,
} from "@/db/account-tests";
import {
  DEFAULT_CHECKLIST_ITEMS,
  type ChecklistState,
} from "@/lib/checklist";

type LabWorkspaceProps = {
  session: VerifiedSession;
  initialProfile: AccountTestProfile | null;
  initialEvents: AccountTestEvent[];
  isNewAccount: boolean;
  databaseConfigured: boolean;
  aiConfigured: boolean;
  callbackSource?: string;
};

function formatDateTime(value?: string | Date | null): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return "U";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function LabWorkspace({
  session,
  initialProfile,
  initialEvents,
  isNewAccount,
  databaseConfigured,
  aiConfigured,
  callbackSource,
}: LabWorkspaceProps) {
  const router = useRouter();

  const [signingOut, setSigningOut] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [testTag, setTestTag] = useState(initialProfile?.testTag ?? "");
  const [notes, setNotes] = useState(initialProfile?.notes ?? "");
  const [checklist, setChecklist] = useState<ChecklistState>(
    initialProfile?.checklist ?? {}
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [events, setEvents] = useState<AccountTestEvent[]>(initialEvents);
  const [eventSummary, setEventSummary] = useState("");
  const [eventStatus, setEventStatus] =
    useState<AccountTestEventStatus>("pass");
  const [addingEvent, setAddingEvent] = useState(false);
  const [clearingEvents, setClearingEvents] = useState(false);
  const [eventError, setEventError] = useState<string | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<{
    tone: "warning" | "error";
    title: string;
    message: string;
  } | null>(null);

  const completedCount = DEFAULT_CHECKLIST_ITEMS.filter(
    (item) => checklist[item.id]
  ).length;
  const progressPct = Math.round(
    (completedCount / DEFAULT_CHECKLIST_ITEMS.length) * 100
  );

  const providerLabel =
    initialProfile?.authProvider === "google" || callbackSource === "google"
      ? "Google OAuth"
      : initialProfile?.authProvider === "email" || callbackSource === "email"
        ? "Email & Password"
        : "Verified Session";

  async function handleCopy(field: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
    } finally {
      router.push("/auth?mode=signup");
      router.refresh();
    }
  }

  function toggleChecklistItem(id: string) {
    setProfileSaved(false);
    setChecklist((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    setSavingProfile(true);

    try {
      const res = await fetch("/api/lab/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testTag, notes, checklist }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!res.ok) {
        setProfileError(data.message || "Could not save test profile.");
      } else {
        setProfileSaved(true);
        window.setTimeout(() => setProfileSaved(false), 2500);
      }
    } catch {
      setProfileError("Network error while saving profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEventError(null);

    const trimmed = eventSummary.trim();
    if (!trimmed) {
      setEventError("Enter an observation to log.");
      return;
    }

    setAddingEvent(true);
    try {
      const res = await fetch("/api/lab/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: trimmed,
          status: eventStatus,
          eventType: "manual_check",
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        event?: AccountTestEvent;
        message?: string;
      };

      if (!res.ok || !data.event) {
        setEventError(data.message || "Could not log observation.");
      } else {
        setEvents((prev) => [data.event!, ...prev]);
        setEventSummary("");
      }
    } catch {
      setEventError("Network error while logging observation.");
    } finally {
      setAddingEvent(false);
    }
  }

  async function handleClearEvents() {
    setEventError(null);
    setClearingEvents(true);
    try {
      const res = await fetch("/api/lab/events", { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        setEventError(data.message || "Could not clear events.");
      } else {
        setEvents([]);
      }
    } catch {
      setEventError("Network error while clearing events.");
    } finally {
      setClearingEvents(false);
    }
  }

  async function handleGenerateAiReport() {
    setAiLoading(true);
    setAiNotice(null);

    try {
      const res = await fetch("/api/ai/report", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        output?: string;
        error?: string;
        message?: string;
      };

      if (res.status === 403) {
        setAiNotice({
          tone: "warning",
          title: "AI Summary Disabled",
          message:
            data.message || "AI text summaries are disabled for this app.",
        });
        return;
      }

      if (res.status === 429) {
        setAiNotice({
          tone: "warning",
          title:
            data.error === "quota_exceeded"
              ? "AI Quota Reached"
              : "Rate Limit Reached",
          message:
            data.message ||
            "AI summary quota or rate limit was reached. Try again later.",
        });
        return;
      }

      if (res.status === 503) {
        setAiNotice({
          tone: "warning",
          title:
            data.error === "platform_quota_exceeded"
              ? "Platform Quota Reached"
              : "AI Temporarily Unavailable",
          message:
            data.message ||
            "AI summary service is unavailable right now. Please try again later.",
        });
        return;
      }

      if (!res.ok) {
        setAiNotice({
          tone: "error",
          title: "Summary Failed",
          message: data.message || "Could not generate an AI QA summary.",
        });
        return;
      }

      setAiOutput(typeof data.output === "string" ? data.output : "");
    } catch {
      setAiNotice({
        tone: "error",
        title: "Connection Error",
        message: "Could not reach the AI summary endpoint.",
      });
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {(isNewAccount || callbackSource === "google") && (
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-5 py-3.5 text-sm text-emerald-900">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <span className="font-semibold">
                {isNewAccount
                  ? "New account verified!"
                  : "Google OAuth callback verified!"}
              </span>{" "}
              <span className="text-emerald-800">
                Server proxy exchanged your session and granted access to{" "}
                <code className="font-mono text-xs">/lab</code>.
              </span>
            </div>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
            {providerLabel}
          </span>
        </div>
      )}

      {/* Top Identity & Session Card */}
      <section className="animate-fade-up rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            {session.user.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={session.user.image}
                alt={session.user.name || session.user.email}
                className="h-14 w-14 rounded-2xl border border-slate-200 object-cover shadow-xs"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-lg font-bold text-white shadow-sm">
                {getInitials(session.user.name, session.user.email)}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                  {session.user.name || "Unnamed Account"}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {providerLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    session.user.emailVerified
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {session.user.emailVerified
                    ? "Email Verified"
                    : "Email Unverified"}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-600">
                {session.user.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="pressable inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            Sign Out &amp; Test New Account
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>USER ID</span>
              <button
                type="button"
                onClick={() => handleCopy("userId", session.user.id)}
                className="inline-flex cursor-pointer items-center gap-1 text-blue-600 hover:text-blue-700"
              >
                {copiedField === "userId" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <p className="mt-1 truncate font-mono text-xs font-medium text-slate-800">
              {session.user.id}
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>SESSION ID</span>
              <button
                type="button"
                onClick={() => handleCopy("sessionId", session.session.id)}
                className="inline-flex cursor-pointer items-center gap-1 text-blue-600 hover:text-blue-700"
              >
                {copiedField === "sessionId" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <p className="mt-1 truncate font-mono text-xs font-medium text-slate-800">
              {session.session.id}
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <span className="text-[11px] font-medium text-slate-500">
              SESSION EXPIRES
            </span>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-xs font-medium text-slate-800">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {formatDateTime(session.session.expiresAt)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <span className="text-[11px] font-medium text-slate-500">
              VERIFIED VISITS
            </span>
            <p className="mt-1 font-mono text-xs font-medium text-slate-800">
              {initialProfile ? `${initialProfile.signInCount} recorded` : "Live session"}
            </p>
          </div>
        </div>
      </section>

      {!databaseConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Neon Postgres not configured</p>
            <p className="mt-0.5 text-amber-800">
              Add <code className="font-mono">DATABASE_URL</code> in your
              environment variables to save verification checklists, test notes,
              and auth event history.
            </p>
          </div>
        </div>
      )}

      {/* Main 2-column Lab Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: QA Checklist & Profile Notes */}
        <section className="animate-fade-up-delay-1 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Account Creation Checklist
              </h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
              {completedCount}/{DEFAULT_CHECKLIST_ITEMS.length} ({progressPct}%)
            </span>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="space-y-2.5">
              {DEFAULT_CHECKLIST_ITEMS.map((item) => {
                const checked = Boolean(checklist[item.id]);
                return (
                  <label
                    key={item.id}
                    className={`pressable flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                      checked
                        ? "border-blue-200 bg-blue-50/40"
                        : "border-slate-200/80 bg-white hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChecklistItem(item.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 accent-blue-600"
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          checked ? "text-slate-900" : "text-slate-800"
                        }`}
                      >
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="test-tag"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Test Run Tag
                </label>
                <input
                  id="test-tag"
                  type="text"
                  maxLength={80}
                  value={testTag}
                  onChange={(e) => {
                    setTestTag(e.target.value);
                    setProfileSaved(false);
                  }}
                  placeholder="e.g. google-new-user-v1"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={savingProfile || !databaseConfigured}
                  className="pressable inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {savingProfile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : profileSaved ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {savingProfile
                    ? "Saving..."
                    : profileSaved
                      ? "Saved to Postgres"
                      : "Save Checklist & Notes"}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="test-notes"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Tester Notes
              </label>
              <textarea
                id="test-notes"
                rows={3}
                maxLength={2000}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setProfileSaved(false);
                }}
                placeholder="Record browser, Google account type (personal/workspace), redirect timing, or edge cases..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
              />
            </div>

            {profileError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{profileError}</span>
              </div>
            )}
          </form>
        </section>

        {/* Right: Event Log & AI QA Summary */}
        <div className="animate-fade-up-delay-2 space-y-6 lg:col-span-5">
          {/* AI QA Summary Card */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  AI QA Summary
                </h2>
              </div>
              <button
                type="button"
                disabled={aiLoading || !aiConfigured}
                onClick={handleGenerateAiReport}
                className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {aiLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {aiLoading ? "Summarizing..." : "Generate Summary"}
              </button>
            </div>

            <p className="mt-1.5 text-xs text-slate-500">
              Summarizes your verified session, checklist completion, and recent
              auth events into a quick QA report.
            </p>

            {!aiConfigured && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                AI summaries are unavailable until{" "}
                <code className="font-mono">APP_GENERATOR_AI_URL</code> and{" "}
                <code className="font-mono">APP_GENERATOR_AI_TOKEN</code> are
                configured in production.
              </div>
            )}

            {aiNotice && (
              <div
                role="status"
                className={`animate-scale-in mt-3 flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                  aiNotice.tone === "warning"
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">{aiNotice.title}</p>
                  <p className="mt-0.5">{aiNotice.message}</p>
                </div>
              </div>
            )}

            {aiOutput && (
              <div className="animate-scale-in mt-3 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5 text-xs leading-relaxed whitespace-pre-wrap text-slate-800">
                {aiOutput}
              </div>
            )}
          </section>

          {/* Event Timeline Card */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Auth &amp; Test Events
              </h2>
              {events.length > 0 && (
                <button
                  type="button"
                  disabled={clearingEvents || !databaseConfigured}
                  onClick={handleClearEvents}
                  className="pressable inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>

            <form onSubmit={handleAddEvent} className="mt-3 space-y-2.5">
              <div className="flex gap-2">
                <select
                  aria-label="Event status"
                  value={eventStatus}
                  onChange={(e) =>
                    setEventStatus(e.target.value as AccountTestEventStatus)
                  }
                  disabled={!databaseConfigured || addingEvent}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500 focus:bg-white"
                >
                  <option value="pass">Pass</option>
                  <option value="warn">Warn</option>
                  <option value="fail">Fail</option>
                  <option value="info">Info</option>
                </select>
                <input
                  type="text"
                  maxLength={300}
                  value={eventSummary}
                  onChange={(e) => setEventSummary(e.target.value)}
                  disabled={!databaseConfigured || addingEvent}
                  placeholder="Log an observation (e.g. avatar loaded)"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                />
                <button
                  type="submit"
                  disabled={!databaseConfigured || addingEvent}
                  aria-label="Add test event"
                  className="pressable inline-flex cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-3 py-2 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {addingEvent ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                </button>
              </div>

              {eventError && (
                <p className="text-xs text-rose-600">{eventError}</p>
              )}
            </form>

            <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
              {events.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  No events logged yet. Sign-ins and manual checks will appear
                  here.
                </p>
              ) : (
                events.map((ev) => (
                  <div
                    key={ev.id}
                    className="animate-scale-in flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                  >
                    {ev.status === "pass" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : ev.status === "warn" ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    ) : ev.status === "fail" ? (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    ) : (
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-800">{ev.summary}</p>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-slate-400">
                        <span>{ev.eventType}</span>
                        <span>·</span>
                        <span>{formatDateTime(ev.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

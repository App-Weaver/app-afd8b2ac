import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FlaskConical,
  KeyRound,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AuthCard } from "@/components/auth-card";
import { QuickSignOut } from "@/components/quick-sign-out";
import { SiteHeader } from "@/components/site-header";
import { getServerSession } from "@/lib/auth/server";
import { getServiceConfigStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [session, config] = await Promise.all([
    getServerSession(),
    Promise.resolve(getServiceConfigStatus()),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader userEmail={session?.user.email ?? null} />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Hero Column */}
          <div className="animate-fade-up space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/90 px-3.5 py-1 text-xs font-semibold text-blue-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Server-Verified Google OAuth &amp; Email Auth
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.1]">
              Test Google account creation{" "}
              <span className="text-blue-600">end to end.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Create accounts with Google OAuth or email and password, inspect
              the server-verified session cookie, track QA checklists in Neon
              Postgres, and log every auth observation in one clean workspace.
            </p>

            {/* 3-step Flow */}
            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <KeyRound className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  1. Initiate OAuth
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Start Google sign-up with a same-origin callback URL via Neon
                  Auth.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  2. Server Exchange
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  The Next.js proxy exchanges the session verifier into an
                  HTTP-only cookie.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <FlaskConical className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  3. Inspect &amp; Log
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Verify claims, run your QA checklist, and store results in
                  Postgres.
                </p>
              </div>
            </div>

            {/* Environment Status Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${
                  config.neonAuthConfigured
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    config.neonAuthConfigured
                      ? "bg-emerald-500"
                      : "bg-amber-500"
                  }`}
                />
                Neon Auth:{" "}
                {config.neonAuthConfigured ? "Ready" : "Needs Setup"}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${
                  config.databaseConfigured
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                <Database className="h-3 w-3" />
                Postgres:{" "}
                {config.databaseConfigured ? "Connected" : "Needs Setup"}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${
                  config.aiConfigured
                    ? "border-blue-200 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-slate-100 text-slate-600"
                }`}
              >
                <Sparkles className="h-3 w-3" />
                AI Summary: {config.aiConfigured ? "Enabled" : "Optional"}
              </span>
            </div>
          </div>

          {/* Right Auth / Active Session Column */}
          <div className="animate-fade-up-delay-1 lg:col-span-5">
            {session ? (
              <div className="animate-scale-in rounded-2xl border border-slate-200/90 bg-white p-6 shadow-lg shadow-slate-900/5 sm:p-7">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Active Verified Session
                </div>

                <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
                  Signed in as {session.user.name || session.user.email}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {session.user.email}
                </p>

                <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 font-mono text-xs text-slate-600">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">User ID</span>
                    <span className="truncate font-medium text-slate-800">
                      {session.user.id}
                    </span>
                  </div>
                  <div className="mt-1.5 flex justify-between gap-2">
                    <span className="text-slate-400">Email Verified</span>
                    <span className="font-medium text-slate-800">
                      {session.user.emailVerified ? "true" : "false"}
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  <Link
                    href="/lab"
                    className="pressable inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700"
                  >
                    <span>Open Account Test Lab</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <QuickSignOut />
                </div>
              </div>
            ) : (
              <AuthCard
                neonAuthConfigured={config.neonAuthConfigured}
                initialMode="signup"
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

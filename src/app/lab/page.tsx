import Link from "next/link";
import { redirect } from "next/navigation";
import { Wrench } from "lucide-react";
import { LabWorkspace } from "@/components/lab-workspace";
import { SiteHeader } from "@/components/site-header";
import {
  listAccountTestEvents,
  syncAccountTestProfile,
} from "@/db/account-tests";
import { getServerSession } from "@/lib/auth/server";
import { getServiceConfigStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

type LabPageProps = {
  searchParams: Promise<{ source?: string }>;
};

export default async function LabPage({ searchParams }: LabPageProps) {
  const config = getServiceConfigStatus();

  if (!config.neonAuthConfigured) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12">
          <div className="animate-scale-in rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2.5 text-amber-700">
              <Wrench className="h-5 w-5" />
              <h1 className="text-lg font-semibold">
                Neon Auth Setup Required
              </h1>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Configure <code className="font-mono">NEON_AUTH_BASE_URL</code>{" "}
              and <code className="font-mono">NEON_AUTH_COOKIE_SECRET</code> in
              your environment variables to verify sessions and access the
              protected Account Test Lab.
            </p>
            <Link
              href="/"
              className="pressable mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Back to Home
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const [session, resolvedSearch] = await Promise.all([
    getServerSession(),
    searchParams,
  ]);

  if (!session) {
    redirect("/auth");
  }

  const rawSource = resolvedSearch.source;
  const detectedProvider =
    rawSource === "google"
      ? "google"
      : rawSource === "email"
        ? "email"
        : "unknown";

  let synced: Awaited<ReturnType<typeof syncAccountTestProfile>> = null;
  let events: Awaited<ReturnType<typeof listAccountTestEvents>> = [];

  if (config.databaseConfigured) {
    try {
      synced = await syncAccountTestProfile({
        userId: session.user.id,
        email: session.user.email,
        displayName: session.user.name,
        detectedProvider,
        recordVisitEvent: detectedProvider !== "unknown",
      });
      events = await listAccountTestEvents(session.user.id, 25);
    } catch {
      // Allow the lab to render verified session data even if DB is temporarily unreachable.
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader userEmail={session.user.email} />
      <main className="flex-1">
        <LabWorkspace
          session={session}
          initialProfile={synced?.profile ?? null}
          initialEvents={events}
          isNewAccount={synced?.isNewAccount ?? false}
          databaseConfigured={config.databaseConfigured}
          aiConfigured={config.aiConfigured}
          callbackSource={rawSource}
        />
      </main>
    </div>
  );
}

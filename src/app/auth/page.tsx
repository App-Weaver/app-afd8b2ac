import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { SiteHeader } from "@/components/site-header";
import { getServerSession } from "@/lib/auth/server";
import { getServiceConfigStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

type AuthPageProps = {
  searchParams: Promise<{ mode?: string }>;
};

export default async function AuthPage({ searchParams }: AuthPageProps) {
  const [session, config, resolvedSearch] = await Promise.all([
    getServerSession(),
    Promise.resolve(getServiceConfigStatus()),
    searchParams,
  ]);

  if (session) {
    redirect("/lab");
  }

  const initialMode =
    resolvedSearch.mode === "signin" ? "signin" : "signup";

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <AuthCard
          neonAuthConfigured={config.neonAuthConfigured}
          initialMode={initialMode}
        />
      </main>
    </div>
  );
}

import Link from "next/link";
import { ShieldCheck, FlaskConical, LogIn } from "lucide-react";

type SiteHeaderProps = {
  userEmail?: string | null;
};

export function SiteHeader({ userEmail }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="pressable group inline-flex items-center gap-2.5 rounded-lg py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/25 transition-transform duration-200 group-hover:scale-105">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              AuthLab
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              Google Account Creation Testbed
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {userEmail ? (
            <>
              <span className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {userEmail}
              </span>
              <Link
                href="/lab"
                className="pressable inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Account Lab
              </Link>
            </>
          ) : (
            <Link
              href="/auth"
              className="pressable inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:border-slate-300 hover:bg-slate-50"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In / Sign Up
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

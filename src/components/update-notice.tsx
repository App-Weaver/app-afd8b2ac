"use client";

import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";

const BUILD_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "";
const CHECK_INTERVAL_MS = 60_000;

export function UpdateNotice() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !BUILD_VERSION) {
      return;
    }

    let cancelled = false;

    const checkVersion = async () => {
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        const latest = typeof data.version === "string" ? data.version : "";
        if (!cancelled && latest && latest !== BUILD_VERSION) {
          setUpdateAvailable(true);
        }
      } catch {
        // Stay silent on network or check errors.
      }
    };

    const intervalId = window.setInterval(checkVersion, CHECK_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkVersion();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  if (!updateAvailable || dismissed) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-notice-in fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-sm text-slate-800 shadow-lg backdrop-blur-md"
    >
      <span className="h-2 w-2 rounded-full bg-blue-600" aria-hidden="true" />
      <span className="font-medium">A new version is available.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Refresh
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss update notice"
        className="pressable cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

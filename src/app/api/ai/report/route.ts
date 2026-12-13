import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import {
  listAccountTestEvents,
  syncAccountTestProfile,
} from "@/db/account-tests";
import { DEFAULT_CHECKLIST_ITEMS } from "@/lib/checklist";

export const dynamic = "force-dynamic";

function parseErrorCode(payload: unknown): string {
  if (!payload || typeof payload !== "object") {
    return "";
  }
  const obj = payload as Record<string, unknown>;
  if (typeof obj.error === "string") return obj.error;
  if (typeof obj.code === "string") return obj.code;
  return "";
}

export async function POST() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "unauthorized", message: "Sign in to generate a QA summary." },
      { status: 401 }
    );
  }

  const aiUrl = process.env.APP_GENERATOR_AI_URL?.trim();
  const aiToken = process.env.APP_GENERATOR_AI_TOKEN?.trim();

  if (!aiUrl || !aiToken) {
    return NextResponse.json(
      {
        error: "ai_not_configured",
        message:
          "AI summaries are not configured in this environment yet.",
      },
      { status: 503 }
    );
  }

  let profileSummary = "Database not configured; summarizing live session only.";
  let eventsSummary = "No persisted events.";

  try {
    const synced = await syncAccountTestProfile({
      userId: session.user.id,
      email: session.user.email,
      displayName: session.user.name,
      recordVisitEvent: false,
    });
    const events = await listAccountTestEvents(session.user.id, 10);

    if (synced?.profile) {
      const p = synced.profile;
      const completed = DEFAULT_CHECKLIST_ITEMS.filter(
        (item) => p.checklist[item.id]
      ).map((item) => item.label);
      const remaining = DEFAULT_CHECKLIST_ITEMS.filter(
        (item) => !p.checklist[item.id]
      ).map((item) => item.label);

      profileSummary = [
        `Provider: ${p.authProvider}`,
        `Sign-in count: ${p.signInCount}`,
        `Test tag: ${p.testTag || "none"}`,
        `Completed checks (${completed.length}/${DEFAULT_CHECKLIST_ITEMS.length}): ${completed.join("; ") || "none"}`,
        `Remaining checks: ${remaining.join("; ") || "none"}`,
        `Tester notes: ${p.notes || "none"}`,
      ].join("\n");
    }

    if (events.length > 0) {
      eventsSummary = events
        .map((e) => `[${e.status.toUpperCase()}] ${e.eventType}: ${e.summary}`)
        .join("\n");
    }
  } catch {
    // Proceed with session-only context if database is temporarily unavailable.
  }

  const input = [
    "Account Creation QA Snapshot:",
    `Email verified: ${session.user.emailVerified ? "yes" : "no"}`,
    `Has display name: ${session.user.name ? "yes" : "no"}`,
    `Has avatar URL: ${session.user.image ? "yes" : "no"}`,
    profileSummary,
    "Recent auth test events:",
    eventsSummary,
  ]
    .join("\n")
    .slice(0, 8000);

  const idempotencyKey = `qa-${session.user.id.replace(/[^A-Za-z0-9._:-]/g, "")}-${Math.floor(Date.now() / 10000)}`.slice(
    0,
    256
  );

  try {
    const response = await fetch(aiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${aiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        operation: "summarize",
        input,
        instructions:
          "Write a concise 3-bullet plain-text QA summary of this Google/email account creation test: what passed, what remains, and one recommended next check.",
        maxOutputTokens: 280,
        idempotencyKey,
      }),
      cache: "no-store",
    });

    const data = await response.json().catch(() => null);

    if (response.status === 403) {
      return NextResponse.json(
        {
          error: "ai_disabled",
          message: "AI text summaries are currently disabled for this app.",
        },
        { status: 403 }
      );
    }

    if (response.status === 429) {
      const code = parseErrorCode(data) || "rate_limited";
      const message =
        code === "quota_exceeded"
          ? "AI summary quota has been reached for this app."
          : code === "concurrency_limited"
            ? "Another AI summary is already running. Please try again in a moment."
            : "AI summary rate limit reached. Please wait a moment and try again.";
      return NextResponse.json({ error: code, message }, { status: 429 });
    }

    if (response.status === 503) {
      const code = parseErrorCode(data) || "unavailable";
      const message =
        code === "platform_quota_exceeded"
          ? "Platform AI quota is temporarily reached. Try again later."
          : "AI summary service is temporarily unavailable. Try again shortly.";
      return NextResponse.json({ error: code, message }, { status: 503 });
    }

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "ai_request_failed",
          message: "Could not generate an AI summary right now.",
        },
        { status: 502 }
      );
    }

    const output =
      data && typeof data === "object" && typeof (data as Record<string, unknown>).output === "string"
        ? String((data as Record<string, unknown>).output)
        : "";

    return NextResponse.json({ output });
  } catch {
    return NextResponse.json(
      {
        error: "unavailable",
        message: "AI summary service could not be reached.",
      },
      { status: 503 }
    );
  }
}

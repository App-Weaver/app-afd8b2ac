import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import {
  addAccountTestEvent,
  clearAccountTestEvents,
  type AccountTestEventStatus,
} from "@/db/account-tests";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES = new Set<AccountTestEventStatus>([
  "pass",
  "warn",
  "fail",
  "info",
]);

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "unauthorized", message: "Sign in to log test events." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const record =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const summary =
    typeof record.summary === "string" ? record.summary.trim() : "";
  const rawStatus =
    typeof record.status === "string" ? record.status.trim() : "pass";
  const status: AccountTestEventStatus = ALLOWED_STATUSES.has(
    rawStatus as AccountTestEventStatus
  )
    ? (rawStatus as AccountTestEventStatus)
    : "pass";
  const eventType =
    typeof record.eventType === "string" && record.eventType.trim().length > 0
      ? record.eventType.trim()
      : "manual_check";

  if (!summary) {
    return NextResponse.json(
      { error: "validation_error", message: "Please enter a test observation." },
      { status: 400 }
    );
  }

  try {
    const event = await addAccountTestEvent({
      userId: session.user.id,
      eventType,
      status,
      summary,
    });

    if (!event) {
      return NextResponse.json(
        {
          error: "database_not_configured",
          message:
            "DATABASE_URL is not configured yet. Add DATABASE_URL to store auth test events.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({ event }, { status: 201 });
  } catch {
    return NextResponse.json(
      {
        error: "database_error",
        message: "Could not record the test event.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "unauthorized", message: "Sign in to manage test events." },
      { status: 401 }
    );
  }

  try {
    const cleared = await clearAccountTestEvents(session.user.id);
    if (!cleared) {
      return NextResponse.json(
        {
          error: "database_not_configured",
          message: "DATABASE_URL is not configured.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      {
        error: "database_error",
        message: "Could not clear test events.",
      },
      { status: 500 }
    );
  }
}

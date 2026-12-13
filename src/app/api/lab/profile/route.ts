import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { updateAccountTestProfile } from "@/db/account-tests";
import { sanitizeChecklist } from "@/lib/checklist";

export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "unauthorized", message: "Sign in to save test profile data." },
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
  const testTag = typeof record.testTag === "string" ? record.testTag : "";
  const notes = typeof record.notes === "string" ? record.notes : "";
  const checklist = sanitizeChecklist(record.checklist);

  try {
    const profile = await updateAccountTestProfile({
      userId: session.user.id,
      email: session.user.email,
      displayName: session.user.name,
      testTag,
      notes,
      checklist,
    });

    if (!profile) {
      return NextResponse.json(
        {
          error: "database_not_configured",
          message:
            "DATABASE_URL is not configured yet. Add DATABASE_URL in your environment variables to persist test data.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({ profile });
  } catch {
    return NextResponse.json(
      {
        error: "database_error",
        message: "Could not save profile to the database.",
      },
      { status: 500 }
    );
  }
}

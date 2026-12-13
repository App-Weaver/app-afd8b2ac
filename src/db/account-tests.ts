import { ensureSchema, getSql } from "@/db";
import { sanitizeChecklist, type ChecklistState } from "@/lib/checklist";

export type AccountTestProfile = {
  userId: string;
  email: string;
  displayName: string;
  authProvider: string;
  testTag: string;
  notes: string;
  checklist: ChecklistState;
  signInCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  updatedAt: string;
};

export type AccountTestEventStatus = "pass" | "warn" | "fail" | "info";

export type AccountTestEvent = {
  id: number;
  userId: string;
  eventType: string;
  status: AccountTestEventStatus;
  summary: string;
  createdAt: string;
};

function mapProfileRow(row: Record<string, unknown>): AccountTestProfile {
  return {
    userId: String(row.user_id),
    email: String(row.email),
    displayName: String(row.display_name ?? ""),
    authProvider: String(row.auth_provider ?? "unknown"),
    testTag: String(row.test_tag ?? ""),
    notes: String(row.notes ?? ""),
    checklist: sanitizeChecklist(row.checklist),
    signInCount: Number(row.sign_in_count ?? 1),
    firstSeenAt: new Date(String(row.first_seen_at)).toISOString(),
    lastSeenAt: new Date(String(row.last_seen_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

function mapEventRow(row: Record<string, unknown>): AccountTestEvent {
  const rawStatus = String(row.status ?? "info");
  const status: AccountTestEventStatus =
    rawStatus === "pass" ||
    rawStatus === "warn" ||
    rawStatus === "fail" ||
    rawStatus === "info"
      ? rawStatus
      : "info";

  return {
    id: Number(row.id),
    userId: String(row.user_id),
    eventType: String(row.event_type),
    status,
    summary: String(row.summary),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function syncAccountTestProfile(params: {
  userId: string;
  email: string;
  displayName: string;
  detectedProvider?: "google" | "email" | "unknown";
  recordVisitEvent?: boolean;
}): Promise<{ profile: AccountTestProfile; isNewAccount: boolean } | null> {
  const ready = await ensureSchema();
  const sql = getSql();
  if (!ready || !sql) {
    return null;
  }

  const existing = await sql`
    SELECT * FROM public.account_test_profiles
    WHERE user_id = ${params.userId}
    LIMIT 1
  `;

  if (existing.length === 0) {
    const provider = params.detectedProvider ?? "unknown";
    const initialChecklist: ChecklistState =
      provider === "google"
        ? { oauth_redirect: true, profile_claims: Boolean(params.email) }
        : { profile_claims: Boolean(params.email) };

    const inserted = await sql`
      INSERT INTO public.account_test_profiles (
        user_id,
        email,
        display_name,
        auth_provider,
        checklist
      )
      VALUES (
        ${params.userId},
        ${params.email},
        ${params.displayName},
        ${provider},
        ${JSON.stringify(initialChecklist)}::jsonb
      )
      RETURNING *
    `;

    const summary =
      provider === "google"
        ? "First verified sign-in via Google OAuth callback."
        : provider === "email"
          ? "First verified sign-in via email and password."
          : "First verified account session recorded.";

    await sql`
      INSERT INTO public.account_test_events (user_id, event_type, status, summary)
      VALUES (${params.userId}, 'account_created', 'pass', ${summary})
    `;

    return {
      profile: mapProfileRow(inserted[0] as Record<string, unknown>),
      isNewAccount: true,
    };
  }

  const currentProvider = String(existing[0].auth_provider ?? "unknown");
  const nextProvider =
    params.detectedProvider && params.detectedProvider !== "unknown"
      ? params.detectedProvider
      : currentProvider;

  const updated = await sql`
    UPDATE public.account_test_profiles
    SET
      email = ${params.email},
      display_name = ${params.displayName},
      auth_provider = ${nextProvider},
      sign_in_count = sign_in_count + ${params.recordVisitEvent ? 1 : 0},
      last_seen_at = NOW(),
      updated_at = NOW()
    WHERE user_id = ${params.userId}
    RETURNING *
  `;

  if (params.recordVisitEvent && params.detectedProvider === "google") {
    await sql`
      INSERT INTO public.account_test_events (user_id, event_type, status, summary)
      VALUES (
        ${params.userId},
        'google_callback_verified',
        'pass',
        'Google OAuth callback exchanged and verified on the server.'
      )
    `;
  } else if (params.recordVisitEvent && params.detectedProvider === "email") {
    await sql`
      INSERT INTO public.account_test_events (user_id, event_type, status, summary)
      VALUES (
        ${params.userId},
        'email_session_verified',
        'pass',
        'Email/password sign-in session verified on the server.'
      )
    `;
  }

  return {
    profile: mapProfileRow(updated[0] as Record<string, unknown>),
    isNewAccount: false,
  };
}

export async function updateAccountTestProfile(params: {
  userId: string;
  email: string;
  displayName: string;
  testTag: string;
  notes: string;
  checklist: ChecklistState;
}): Promise<AccountTestProfile | null> {
  const ready = await ensureSchema();
  const sql = getSql();
  if (!ready || !sql) {
    return null;
  }

  const safeTag = params.testTag.trim().slice(0, 80);
  const safeNotes = params.notes.trim().slice(0, 2000);
  const safeChecklist = sanitizeChecklist(params.checklist);

  const rows = await sql`
    INSERT INTO public.account_test_profiles (
      user_id,
      email,
      display_name,
      test_tag,
      notes,
      checklist,
      updated_at
    )
    VALUES (
      ${params.userId},
      ${params.email},
      ${params.displayName},
      ${safeTag},
      ${safeNotes},
      ${JSON.stringify(safeChecklist)}::jsonb,
      NOW()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      email = EXCLUDED.email,
      display_name = EXCLUDED.display_name,
      test_tag = EXCLUDED.test_tag,
      notes = EXCLUDED.notes,
      checklist = EXCLUDED.checklist,
      updated_at = NOW()
    RETURNING *
  `;

  return mapProfileRow(rows[0] as Record<string, unknown>);
}

export async function listAccountTestEvents(
  userId: string,
  limit = 25
): Promise<AccountTestEvent[]> {
  const ready = await ensureSchema();
  const sql = getSql();
  if (!ready || !sql) {
    return [];
  }

  const rows = await sql`
    SELECT id, user_id, event_type, status, summary, created_at
    FROM public.account_test_events
    WHERE user_id = ${userId}
    ORDER BY created_at DESC, id DESC
    LIMIT ${limit}
  `;

  return rows.map((row) => mapEventRow(row as Record<string, unknown>));
}

export async function addAccountTestEvent(params: {
  userId: string;
  eventType: string;
  status: AccountTestEventStatus;
  summary: string;
}): Promise<AccountTestEvent | null> {
  const ready = await ensureSchema();
  const sql = getSql();
  if (!ready || !sql) {
    return null;
  }

  const safeType = params.eventType.trim().slice(0, 48) || "manual_check";
  const safeSummary = params.summary.trim().slice(0, 300);

  const rows = await sql`
    INSERT INTO public.account_test_events (user_id, event_type, status, summary)
    VALUES (${params.userId}, ${safeType}, ${params.status}, ${safeSummary})
    RETURNING id, user_id, event_type, status, summary, created_at
  `;

  return mapEventRow(rows[0] as Record<string, unknown>);
}

export async function clearAccountTestEvents(userId: string): Promise<boolean> {
  const ready = await ensureSchema();
  const sql = getSql();
  if (!ready || !sql) {
    return false;
  }

  await sql`
    DELETE FROM public.account_test_events
    WHERE user_id = ${userId}
  `;

  return true;
}

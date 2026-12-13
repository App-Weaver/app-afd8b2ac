import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let cachedSql: NeonQueryFunction<false, false> | null = null;
let schemaReadyPromise: Promise<void> | null = null;

export function getSql(): NeonQueryFunction<false, false> | null {
  if (cachedSql) {
    return cachedSql;
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    return null;
  }

  cachedSql = neon(databaseUrl);
  return cachedSql;
}

export async function ensureSchema(): Promise<boolean> {
  const sql = getSql();
  if (!sql) {
    return false;
  }

  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS public.account_test_profiles (
          user_id TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          display_name TEXT NOT NULL DEFAULT '',
          auth_provider TEXT NOT NULL DEFAULT 'unknown',
          test_tag TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '',
          checklist JSONB NOT NULL DEFAULT '{}'::jsonb,
          sign_in_count INTEGER NOT NULL DEFAULT 1,
          first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS public.account_test_events (
          id BIGSERIAL PRIMARY KEY,
          user_id TEXT NOT NULL,
          event_type TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pass',
          summary TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_account_test_events_user_created
          ON public.account_test_events (user_id, created_at DESC)
      `;
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }

  await schemaReadyPromise;
  return true;
}

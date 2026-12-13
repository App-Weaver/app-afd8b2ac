export type ChecklistItem = {
  id: string;
  label: string;
  description: string;
};

export const DEFAULT_CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: "oauth_redirect",
    label: "OAuth redirect & session cookie exchange",
    description:
      "Google returned with a session verifier and server proxy issued a valid session cookie.",
  },
  {
    id: "profile_claims",
    label: "Email, display name & avatar populated",
    description:
      "Account metadata from the identity provider appeared accurately on the verified session.",
  },
  {
    id: "protected_reload",
    label: "Protected route persists across refresh",
    description:
      "Reloading /lab keeps the user authenticated via server-side session verification.",
  },
  {
    id: "postgres_write",
    label: "App database read/write succeeded",
    description:
      "Saving test notes or logging an observation persisted cleanly to Neon Postgres.",
  },
  {
    id: "signout_relogin",
    label: "Sign-out clears session cleanly",
    description:
      "Signing out revokes access to /lab and allows testing another Google or email account.",
  },
];

export type ChecklistState = Record<string, boolean>;

export function sanitizeChecklist(input: unknown): ChecklistState {
  const validIds = new Set(DEFAULT_CHECKLIST_ITEMS.map((item) => item.id));
  const result: ChecklistState = {};
  if (input && typeof input === "object" && !Array.isArray(input)) {
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (validIds.has(key) && typeof value === "boolean") {
        result[key] = value;
      }
    }
  }
  return result;
}

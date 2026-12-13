export type ServiceConfigStatus = {
  neonAuthConfigured: boolean;
  databaseConfigured: boolean;
  aiConfigured: boolean;
};

export function getServiceConfigStatus(): ServiceConfigStatus {
  const authBaseUrl = process.env.NEON_AUTH_BASE_URL?.trim() ?? "";
  const authCookieSecret = process.env.NEON_AUTH_COOKIE_SECRET?.trim() ?? "";
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
  const aiUrl = process.env.APP_GENERATOR_AI_URL?.trim() ?? "";
  const aiToken = process.env.APP_GENERATOR_AI_TOKEN?.trim() ?? "";

  return {
    neonAuthConfigured:
      authBaseUrl.length > 0 && authCookieSecret.length >= 32,
    databaseConfigured: databaseUrl.length > 0,
    aiConfigured: aiUrl.length > 0 && aiToken.length > 0,
  };
}

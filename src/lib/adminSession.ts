type Session = {
  claims: Record<string, unknown>;
  signInProvider: string | null;
};

export function adminSessionRemaining(token: Session | null, now: number): number {
  if (!token || token.signInProvider !== "google.com" ||
      token.claims.email !== "seojuyung@gmail.com" || token.claims.email_verified !== true) return 0;
  const start = token.claims.auth_time;
  if (typeof start !== "number" || !Number.isSafeInteger(start)) return 0;
  const age = now - start * 1000;
  return age >= 0 ? Math.max(0, 8 * 3600_000 - age) : 0;
}

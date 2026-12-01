import type { SessionPayload } from "@/lib/auth/session";

/**
 * Public demo deployment: a second Vercel project built from this same
 * repo with NEXT_PUBLIC_DEMO_MODE=1, `DATA_BACKEND=turso` and its own
 * Turso database holding a sample team.
 *
 * In demo mode there is no login — every request is the coach of the
 * sample team — and the AI lineup analysis (Anthropic) is off. Vercel
 * Cron calls /api/demo/reset every night to reseed the data. The real
 * deployment never sets NEXT_PUBLIC_DEMO_MODE, so none of this applies.
 *
 * NEXT_PUBLIC_ so it's inlined at build time and works in client
 * components too (it's a flag, not a secret).
 */
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === "1";

export const DEMO_TEAM_ID = "demo-fc";

export const DEMO_SESSION: SessionPayload = {
  userId: "demo-coach",
  teamId: DEMO_TEAM_ID,
  teamName: "Demo FC",
  username: "dt",
};

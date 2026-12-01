import { NextRequest, NextResponse } from "next/server";
import { IS_DEMO } from "@/lib/demo";
import { demoResetStatements } from "@/lib/demo-seed";
import { getTursoClient, JSON_DOCUMENTS_TABLE } from "@/lib/data/turso-json-store";

/**
 * Nightly reseed of the demo data, called by Vercel Cron (vercel.json),
 * which sends `Authorization: Bearer $CRON_SECRET`. The cron is defined
 * for every deployment of this repo, so on the real one this route must
 * do nothing: it 404s unless demo mode is on.
 */
export async function GET(request: NextRequest) {
  if (!IS_DEMO) {
    return new NextResponse(null, { status: 404 });
  }
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getTursoClient();
  await db.execute(JSON_DOCUMENTS_TABLE);
  const statements = await demoResetStatements();
  await db.batch(statements, "write");
  return NextResponse.json({ ok: true, documents: statements.length - 1 });
}

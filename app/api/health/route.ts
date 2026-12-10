import { connection, NextResponse } from "next/server";

// Which settings this deployment can see. Reports presence only, never a value.
export async function GET() {
  await connection(); // read the environment at request time, not at build time
  const present = (name: string) => Boolean(process.env[name]?.trim());
  const secretLength = process.env.SESSION_SECRET?.length ?? 0;
  const checks = {
    SUPABASE_URL: present("SUPABASE_URL"),
    SUPABASE_SERVICE_ROLE_KEY: present("SUPABASE_SERVICE_ROLE_KEY"),
    SESSION_SECRET: secretLength >= 32 ? "ok" : secretLength ? "too short (needs 32+ characters)" : false,
    LINE_CHANNEL_ID: present("LINE_CHANNEL_ID"),
    NEXT_PUBLIC_LIFF_ID: present("NEXT_PUBLIC_LIFF_ID"),
  };
  const ready = Object.values(checks).every((value) => value === true || value === "ok");
  // Optional: only the yearly clean-up of old history needs it.
  const optional = { CRON_SECRET: (process.env.CRON_SECRET?.length ?? 0) >= 16 };
  return NextResponse.json({ ready, checks, optional }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}

import { NextRequest, NextResponse } from "next/server";
import { supabaseRest } from "../../../../lib/supabase";

const manilaMonth = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value;
  return { year: part("year")!, month: part("month")!, day: part("day")! };
};

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const current = manilaMonth();
  if (current.day !== "01")
    return NextResponse.json({ ok: true, skipped: "Not Manila month-end." });
  const date = new Date(`${current.year}-${current.month}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - 1);
  const targetMonth = date.toISOString().slice(0, 10);
  const archived = await supabaseRest("rpc/archive_product_posting_month", {
    method: "POST",
    body: JSON.stringify({ target_month: targetMonth }),
  });
  if (!archived.ok)
    return NextResponse.json(
      { error: "Monthly product report archive failed." },
      { status: 500 },
    );
  return NextResponse.json({
    ok: true,
    targetMonth,
    reportId: await archived.json(),
  });
}

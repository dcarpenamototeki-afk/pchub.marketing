import { NextRequest, NextResponse } from "next/server";
import { getSupabaseUser, supabaseRest } from "../../../../lib/supabase";

async function requireAdmin(request: NextRequest) {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");
  if (!token)
    return {
      error: NextResponse.json({ error: "Login required." }, { status: 401 }),
    };
  const user = await getSupabaseUser(token);
  if (!user)
    return {
      error: NextResponse.json(
        { error: "Invalid login session." },
        { status: 401 },
      ),
    };
  const profileResponse = await supabaseRest(
    `profiles?id=eq.${user.id}&select=approval_status,role`,
  );
  const [profile] = (await profileResponse.json().catch(() => [])) as Array<{
    approval_status: string;
    role: string;
  }>;
  if (profile?.approval_status !== "approved" || profile.role !== "admin")
    return {
      error: NextResponse.json(
        { error: "Only an approved admin can view monthly reports." },
        { status: 403 },
      ),
    };
  return { profile };
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;
  const reportsResponse = await supabaseRest(
    "product_posting_monthly_reports?select=*&order=report_month.desc",
  );
  if (!reportsResponse.ok)
    return NextResponse.json(
      { error: "Unable to load monthly reports." },
      { status: 500 },
    );
  const reports = (await reportsResponse.json()) as Array<{ id: string }>;
  if (!reports[0]) return NextResponse.json({ reports: [], items: [] });
  const itemsResponse = await supabaseRest(
    `product_posting_monthly_report_items?report_id=eq.${encodeURIComponent(reports[0].id)}&select=*&order=entry_date.asc`,
  );
  if (!itemsResponse.ok)
    return NextResponse.json(
      { error: "Unable to load monthly report items." },
      { status: 500 },
    );
  return NextResponse.json({ reports, items: await itemsResponse.json() });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;
  const { month } = (await request.json().catch(() => ({}))) as {
    month?: string;
  };
  if (!month || !/^\d{4}-\d{2}-01$/.test(month))
    return NextResponse.json(
      { error: "Choose the first day of the month to archive." },
      { status: 400 },
    );
  const archived = await supabaseRest("rpc/archive_product_posting_month", {
    method: "POST",
    body: JSON.stringify({ target_month: month }),
  });
  if (!archived.ok)
    return NextResponse.json(
      { error: "Unable to generate the monthly report." },
      { status: 500 },
    );
  return NextResponse.json({ reportId: await archived.json() });
}

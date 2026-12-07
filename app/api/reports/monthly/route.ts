import { NextRequest, NextResponse } from "next/server";
import { getSupabaseUser, supabaseRest } from "../../../../lib/supabase";

const escapeXml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&apos;");

const cell = (value: unknown) =>
  `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`;

export async function GET(request: NextRequest) {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");
  if (!token)
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  const user = await getSupabaseUser(token);
  if (!user)
    return NextResponse.json(
      { error: "Invalid login session." },
      { status: 401 },
    );
  const profileResponse = await supabaseRest(
    `profiles?id=eq.${user.id}&select=approval_status`,
  );
  const [profile] = (await profileResponse.json().catch(() => [])) as Array<{
    approval_status: string;
  }>;
  if (profile?.approval_status !== "approved")
    return NextResponse.json(
      { error: "This account is waiting for admin approval." },
      { status: 403 },
    );

  const year = Number(request.nextUrl.searchParams.get("year"));
  const month = Number(request.nextUrl.searchParams.get("month"));
  if (
    !Number.isInteger(year) ||
    year < 2026 ||
    year > 2100 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  )
    return NextResponse.json(
      { error: "Choose a valid report month." },
      { status: 400 },
    );
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = new Date(Date.UTC(year, month, 1));
  const end = endDate.toISOString().slice(0, 10);
  const rowsResponse = await supabaseRest(
    `marketing_posts?date=gte.${start}&date=lt.${end}&select=title,content_type,platform,format,owners,status,date,posted_time,url,workflow_status,created_at,published_at,completed_at&order=date.asc`,
  );
  if (!rowsResponse.ok)
    return NextResponse.json(
      { error: "Unable to prepare the monthly report." },
      { status: 500 },
    );
  const rows = (await rowsResponse.json()) as Array<Record<string, unknown>>;
  const monthName = new Intl.DateTimeFormat("en-US", { month: "long" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
  const headers = [
    "Content title",
    "Category",
    "Platform",
    "Format",
    "Assigned to",
    "Status",
    "Workflow",
    "Scheduled date",
    "Posting time",
    "Date added",
    "Date published",
    "Post link",
  ];
  const body = rows
    .map(
      (row) =>
        `<Row>${[
          row.title,
          row.content_type,
          row.platform,
          row.format,
          Array.isArray(row.owners) ? row.owners.join(", ") : "",
          row.status,
          row.workflow_status,
          row.date,
          row.posted_time,
          row.created_at,
          row.published_at ?? row.completed_at,
          row.url,
        ]
          .map(cell)
          .join("")}</Row>`,
    )
    .join("");
  const workbook = `<?xml version="1.0"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="${monthName} ${year}">
    <Table>
      <Row><Cell ss:MergeAcross="11"><Data ss:Type="String">PC Hub Marketing Monthly Report — ${monthName} ${year}</Data></Cell></Row>
      <Row>${headers.map(cell).join("")}</Row>
      ${body}
    </Table>
  </Worksheet>
</Workbook>`;
  return new NextResponse(workbook, {
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="PC-Hub-Marketing-${year}-${String(month).padStart(2, "0")}.xls"`,
      "Cache-Control": "no-store",
    },
  });
}

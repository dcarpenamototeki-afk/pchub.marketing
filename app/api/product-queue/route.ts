import { NextRequest, NextResponse } from "next/server";
import { getSupabaseUser, supabaseRest } from "../../../lib/supabase";
import { accountName, manilaDate } from "../../../lib/entry-details";
import { postToRow } from "../../../lib/post-storage";
import type { Post } from "../../../lib/marketing";

type Profile = { approval_status: string; role: string; username: string };
async function auth(request: NextRequest) {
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
  const response = await supabaseRest(
    `profiles?id=eq.${user.id}&select=approval_status,role,username`,
  );
  const [profile] = (await response.json().catch(() => [])) as Profile[];
  if (!profile || profile.approval_status !== "approved")
    return {
      error: NextResponse.json(
        { error: "This account is waiting for admin approval." },
        { status: 403 },
      ),
    };
  return { user, profile };
}

export async function GET(request: NextRequest) {
  const session = await auth(request);
  if (session.error) return session.error;
  const response = await supabaseRest(
    "product_posting_queue?archived_at=is.null&select=*&order=created_at.desc",
  );
  if (!response.ok)
    return NextResponse.json(
      { error: "Unable to load product list." },
      { status: 500 },
    );
  return NextResponse.json(await response.json());
}

export async function POST(request: NextRequest) {
  const session = await auth(request);
  if (session.error) return session.error;
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    products?: string[];
    id?: string;
    postedAt?: string;
    postedUrl?: string;
  } | null;
  if (!body)
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  if (body.action === "import") {
    if (session.profile.role !== "admin")
      return NextResponse.json(
        { error: "Only an admin can add products." },
        { status: 403 },
      );
    const products = [
      ...new Set(
        (body.products ?? [])
          .map((value) => value.trim())
          .filter((value) => value.length > 0 && value.length <= 2000),
      ),
    ];
    if (!products.length)
      return NextResponse.json(
        { error: "Paste at least one product." },
        { status: 400 },
      );
    const response = await supabaseRest("product_posting_queue", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(
        products.map((product_text) => ({
          product_text,
          created_by: session.profile.username,
        })),
      ),
    });
    if (!response.ok)
      return NextResponse.json(
        { error: "Unable to add products." },
        { status: 500 },
      );
    return NextResponse.json(await response.json());
  }
  if (body.action === "accept" && typeof body.id === "string") {
    const team = await supabaseRest("team_members?active=eq.true&select=name");
    const names = team.ok
      ? ((await team.json()) as { name: string }[]).map((row) => row.name)
      : [];
    const name = accountName(session.profile.username, names);
    const claim = await supabaseRest(
      `product_posting_queue?id=eq.${encodeURIComponent(body.id)}&status=eq.Available`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          status: "For production",
          accepted_by: name,
          accepted_at: new Date().toISOString(),
        }),
      },
    );
    if (!claim.ok)
      return NextResponse.json(
        { error: "Unable to accept product." },
        { status: 500 },
      );
    const [queue] = (await claim.json()) as Array<{
      id: string;
      product_text: string;
    }>;
    if (!queue)
      return NextResponse.json(
        { error: "This product has already been accepted." },
        { status: 409 },
      );
    const post: Post = {
      id: crypto.randomUUID(),
      title: queue.product_text,
      contentType: "Product showcase",
      platform: "Facebook",
      format: "Reel",
      owners: [name],
      date: manilaDate(),
      postedTime: "",
      status: "Planned",
      url: "",
      views: null,
      likes: null,
      comments: null,
      shares: null,
      caption: "",
      assetUrl: "",
      assetType: "video",
      coverUrl: "",
      imageTwoUrl: "",
      delayReason: "",
      completedAt: null,
      assignmentDate: manilaDate(),
      acceptedAt: new Date().toISOString(),
      workflowStatus: "In production",
      adminNotes: "",
      productQueueId: queue.id,
    };
    const saved = await supabaseRest("marketing_posts?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(postToRow(post)),
    });
    if (!saved.ok)
      return NextResponse.json(
        {
          error:
            "Product was accepted but its production task could not be created.",
        },
        { status: 500 },
      );
    const [created] = (await saved.json()) as unknown[];
    await supabaseRest(
      `product_posting_queue?id=eq.${encodeURIComponent(queue.id)}`,
      { method: "PATCH", body: JSON.stringify({ post_id: post.id }) },
    );
    return NextResponse.json({ queue, post: created });
  }
  if (body.action === "mark-posted" && typeof body.id === "string") {
    if (!body.postedAt || !/^\d{4}-\d{2}-\d{2}$/.test(body.postedAt))
      return NextResponse.json(
        { error: "Choose a valid posted date." },
        { status: 400 },
      );
    const postedUrl = body.postedUrl?.trim() ?? "";
    if (postedUrl) {
      try {
        const link = new URL(postedUrl);
        if (
          link.protocol !== "https:" ||
          ![
            "facebook.com",
            "www.facebook.com",
            "m.facebook.com",
            "fb.watch",
          ].includes(link.hostname)
        )
          throw Error();
      } catch {
        return NextResponse.json(
          { error: "Use an HTTPS Facebook link, or leave the link blank." },
          { status: 400 },
        );
      }
    }
    const queueResponse = await supabaseRest(
      `product_posting_queue?id=eq.${encodeURIComponent(body.id)}&archived_at=is.null&select=id,accepted_by`,
    );
    const [queue] = (await queueResponse.json().catch(() => [])) as Array<{
      id: string;
      accepted_by: string | null;
    }>;
    if (!queue)
      return NextResponse.json(
        { error: "Product not found." },
        { status: 404 },
      );
    const team = await supabaseRest("team_members?active=eq.true&select=name");
    const names = team.ok
      ? ((await team.json()) as { name: string }[]).map((row) => row.name)
      : [];
    const name = accountName(session.profile.username, names);
    if (session.profile.role !== "admin" && queue.accepted_by !== name)
      return NextResponse.json(
        { error: "Only the assigned editor can mark this product as posted." },
        { status: 403 },
      );
    const updated = await supabaseRest(
      `product_posting_queue?id=eq.${encodeURIComponent(queue.id)}`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          status: "Posted",
          posted_at: `${body.postedAt}T12:00:00+08:00`,
          posted_url: postedUrl,
        }),
      },
    );
    if (!updated.ok)
      return NextResponse.json(
        { error: "Unable to update the posted product." },
        { status: 500 },
      );
    const [updatedRow] = (await updated.json()) as unknown[];
    return NextResponse.json(updatedRow);
  }
  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}

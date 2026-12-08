import { accountName, entryIdentity } from "../../../lib/entry-details";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseUser, supabaseRest } from "../../../lib/supabase";
import { validatePost } from "../../../lib/marketing";

import {
  postFields as fields,
  postToRow,
  normalizePost,
} from "../../../lib/post-storage";
import type { Post } from "../../../lib/marketing";

async function requireUser(request: NextRequest) {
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
    `profiles?id=eq.${user.id}&select=approval_status,role,username`,
  );
  const [profile] = (await profileResponse.json().catch(() => [])) as Array<{
    approval_status: string;
    role: string;
    username: string;
  }>;
  if (!profile || profile.approval_status !== "approved")
    return {
      error: NextResponse.json(
        { error: "This account is waiting for admin approval." },
        { status: 403 },
      ),
    };
  return { user, profile };
}

async function jsonError(response: Response) {
  const body = (await response.json().catch(() => ({}))) as {
    message?: string;
    hint?: string;
  };
  return NextResponse.json(
    { error: body.message ?? body.hint ?? "Supabase request failed." },
    { status: 500 },
  );
}

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if (auth.error) return auth.error;
  let selectedFields = fields,
    mediaPending = false,
    delayPending = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    const posts = await supabaseRest(
      `marketing_posts?select=${encodeURIComponent(selectedFields)}&order=date.asc`,
    );
    if (posts.ok) {
      const rows = (await posts.json()) as Post[];
      return NextResponse.json(
        rows.map((post) =>
          normalizePost({
            ...post,
            ...(mediaPending ? { imageTwoUrl: "" } : {}),
            ...(delayPending ? { delayReason: undefined } : {}),
          }),
        ),
        {
          headers: {
            "X-PC-Hub-Calendar": "2",
            ...(mediaPending ? { "X-PC-Hub-Media-Migration": "pending" } : {}),
            ...(delayPending ? { "X-PC-Hub-Delay-Migration": "pending" } : {}),
          },
        },
      );
    }
    const body = (await posts.json().catch(() => ({}))) as { message?: string };
    if (body.message?.includes("image_two_url") && !mediaPending) {
      selectedFields = selectedFields.replace(",imageTwoUrl:image_two_url", "");
      mediaPending = true;
      continue;
    }
    if (body.message?.includes("delay_reason") && !delayPending) {
      selectedFields = selectedFields.replace(",delayReason:delay_reason", "");
      delayPending = true;
      continue;
    }
    return NextResponse.json(
      { error: body.message ?? "Unable to load entries." },
      { status: 500 },
    );
  }
  return NextResponse.json(
    { error: "Unable to load entries." },
    { status: 500 },
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (auth.error) return auth.error;
  let post;
  try {
    let raw = (await request.json()) as Record<string, unknown>;
    if (typeof raw?.id !== "string" || !raw.id || raw.id.length > 100)
      return NextResponse.json({ error: "Invalid entry id." }, { status: 400 });
    const existing = await supabaseRest(
      `marketing_posts?id=eq.${encodeURIComponent(raw.id)}&select=${encodeURIComponent(fields)}`,
    );
    if (!existing.ok) return jsonError(existing);
    const [stored] = (await existing.json()) as Post[];
    const current = stored ? normalizePost(stored) : undefined;
    const team = await supabaseRest("team_members?active=eq.true&select=name");
    if (!team.ok) return jsonError(team);
    const names = ((await team.json()) as { name: string }[]).map(
      (row) => row.name,
    );
    const name = accountName(auth.profile.username, names);
    if (auth.profile.role !== "admin") {
      if (!current) {
        if (raw.selfService !== true || !names.includes(name))
          return NextResponse.json(
            { error: "Use Employee Posting Tool to create your own task." },
            { status: 403 },
          );
        raw = {
          ...raw,
          owners: [name],
          status: "Planned",
          url: "",
          views: null,
          likes: null,
          comments: null,
          shares: null,
          completedAt: null,
          workflowStatus: "In production",
          acceptedAt: new Date().toISOString(),
          finalApprovedAt: "",
          qualityScore: null,
          adminNotes: "",
        };
      } else {
        const accepting =
          current.workflowStatus === "Assigned" &&
          raw.workflowStatus === "In production" &&
          !current.acceptedAt &&
          current.owners.includes(name);
        const producing =
          Boolean(current.acceptedAt) &&
          current.owners.includes(name) &&
          ["In production", "Revision"].includes(current.workflowStatus ?? "");
        if (!accepting && !producing)
          return NextResponse.json(
            {
              error:
                "Only the assigned editor may accept or update an active production task. All deadlines, approvals, posting, and status changes are managed by an admin.",
            },
            { status: 403 },
          );
        raw = accepting
          ? {
              ...current,
              workflowStatus: "In production",
              acceptedAt: new Date().toISOString(),
            }
          : {
              ...current,
              title: raw.title,
              contentType: raw.contentType,
              platform: raw.platform,
              format: raw.format,
              date: raw.date,
              postedTime: raw.postedTime,
              caption: raw.caption,
              assetUrl: raw.assetUrl,
              assetType: raw.assetType,
              coverUrl: raw.coverUrl,
              imageTwoUrl: raw.imageTwoUrl,
            };
      }
    }
    if (
      raw.completedAt &&
      !current?.completedAt &&
      (raw.status !== "Published" ||
        typeof raw.url !== "string" ||
        !raw.url.trim())
    )
      return NextResponse.json(
        { error: "Add the published post link to mark this entry Done." },
        { status: 400 },
      );
    const identity = entryIdentity(
      current,
      auth.user.id,
      name,
      String(raw.status),
      Boolean(raw.completedAt),
      new Date().toISOString(),
    );
    post = validatePost({ ...raw, ...identity });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid entry." },
      { status: 400 },
    );
  }
  const saved = await supabaseRest(
    `marketing_posts?on_conflict=id&select=${encodeURIComponent(fields)}`,
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify(postToRow(post)),
    },
  );
  if (!saved.ok) return jsonError(saved);
  const [data] = (await saved.json()) as Post[];
  if (data.productQueueId) {
    const queueStatus =
      data.workflowStatus === "Denied"
        ? "Denied"
        : data.status === "Published"
          ? "Published"
          : data.status === "Scheduled"
            ? "Scheduled"
            : data.workflowStatus === "Approved"
              ? "For posting"
              : null;
    if (queueStatus)
      await supabaseRest(
        `product_posting_queue?id=eq.${encodeURIComponent(data.productQueueId)}`,
        { method: "PATCH", body: JSON.stringify({ status: queueStatus }) },
      );
  }
  return NextResponse.json(normalizePost(data));
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser(request);
  if (auth.error) return auth.error;
  if (auth.profile.role !== "admin")
    return NextResponse.json(
      { error: "Only admins can delete posts." },
      { status: 403 },
    );
  const id = request.nextUrl.searchParams.get("id");
  if (!id)
    return NextResponse.json(
      { error: "Post id is required." },
      { status: 400 },
    );
  const existing = await supabaseRest(
    `marketing_posts?id=eq.${encodeURIComponent(id)}&select=product_queue_id`,
  );
  if (!existing.ok) return jsonError(existing);
  const [post] = (await existing.json()) as Array<{
    product_queue_id?: string | null;
  }>;
  if (!post)
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  const removed = await supabaseRest(
    `marketing_posts?id=eq.${encodeURIComponent(id)}`,
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
  if (!removed.ok) return jsonError(removed);
  if (post.product_queue_id) {
    const restored = await supabaseRest(
      `product_posting_queue?id=eq.${encodeURIComponent(post.product_queue_id)}&archived_at=is.null`,
      {
        method: "PATCH",
        body: JSON.stringify({
          status: "Available",
          accepted_by: null,
          accepted_at: null,
          post_id: null,
          posted_at: null,
          posted_url: "",
        }),
      },
    );
    if (!restored.ok)
      return NextResponse.json(
        {
          error:
            "The production task was deleted, but the product could not be restored to Available.",
        },
        { status: 500 },
      );
  }
  return NextResponse.json({
    ok: true,
    restoredProduct: Boolean(post.product_queue_id),
  });
}

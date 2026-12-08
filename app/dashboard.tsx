"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  ChartNoAxesCombined,
  Users,
  Monitor,
  Plus,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Check,
  Link2,
  X,
  ArrowRight,
  RefreshCw,
  Search,
  LogOut,
  Bell,
} from "lucide-react";
import {
  Post,
  staff as initialStaff,
  workflowStatuses,
  contentTypes,
  workTypes,
  defaultDifficultyPoints,
  DAILY_POINT_TARGET,
  isApprovedProduction,
  validatePost,
  seedPosts,
} from "../lib/marketing";
import { teamKpi } from "../lib/kpi";
import { getBrowserSupabaseClient, hasSupabaseConfig } from "../lib/supabase";
import { AssetLinks } from "../components/asset-links";
import { PixieAssistant } from "../components/pixie-assistant";
import {
  accountName,
  manilaTimestamp,
  clockTime,
  manilaDate,
  mondayOfWeek,
  daysBefore,
} from "../lib/entry-details";
const sections = [
  "Overview",
  "Product List",
  "Production Tracking",
  "For Posting",
  "Calendar",
  "Analytics",
  "Team KPI",
];
const icons = [
  LayoutDashboard,
  Monitor,
  Monitor,
  Link2,
  CalendarDays,
  ChartNoAxesCombined,
  Users,
];
const navEmojis = ["🏠", "📦", "🎬", "📤", "📅", "📈", "👥"];
const reportMonths = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const fmt = (n: number) =>
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
function Avatar({ name }: { name: string }) {
  return (
    <span className={"avatar " + name.toLowerCase()} title={name}>
      {name[0]}
    </span>
  );
}
function Platform({ name }: { name: string }) {
  return (
    <span className={"platform " + name.toLowerCase()}>
      {name === "Facebook" ? "f" : name === "Instagram" ? "◎" : "♪"}
    </span>
  );
}
function productionKpi(
  posts: Post[],
  name: string,
  start: string,
  end: string,
) {
  const approved = posts.filter(
    (post) =>
      post.owners.includes(name) &&
      post.productionDate &&
      post.productionDate >= start &&
      post.productionDate <= end &&
      isApprovedProduction(post),
  );
  const workingDays = new Set(approved.map((post) => post.productionDate)).size;
  const scored = approved.filter(
    (post) => post.qualityScore !== null && post.qualityScore !== undefined,
  );
  return {
    points: approved.reduce(
      (total, post) => total + (post.difficultyPoints ?? 0),
      0,
    ),
    target: workingDays * DAILY_POINT_TARGET,
    workingDays,
    approved: approved.length,
    quality: scored.length
      ? scored.reduce((total, post) => total + (post.qualityScore ?? 0), 0) /
        scored.length
      : null,
  };
}
export default function Dashboard() {
  const [view, setView] = useState("Overview"),
    [posts, setPosts] = useState<Post[]>([]),
    [productQueue, setProductQueue] = useState<
      Array<{
        id: string;
        product_text: string;
        status: string;
        accepted_by?: string | null;
        post_id?: string | null;
        created_at: string;
        accepted_at?: string | null;
        posted_at?: string | null;
        posted_url?: string | null;
      }>
    >([]),
    [monthlyReports, setMonthlyReports] = useState<
      Array<{ id: string; report_month: string; generated_at: string }>
    >([]),
    [monthlyReportItems, setMonthlyReportItems] = useState<
      Array<{
        id: string;
        product_text: string;
        entry_date: string;
        assigned_to?: string | null;
        status: string;
        admin_task?: string | null;
        date_posted?: string | null;
        date_published?: string | null;
        days_to_post: number;
        is_overdue: boolean;
        facebook_url?: string | null;
      }>
    >([]),
    [staff, setStaff] = useState<string[]>(initialStaff),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [platform, setPlatform] = useState("All platforms"),
    [person, setPerson] = useState("All members"),
    [taskCategory, setTaskCategory] = useState("Informative"),
    [taskPlatform, setTaskPlatform] = useState("Facebook"),
    [taskOwner, setTaskOwner] = useState(""),
    [reportYear, setReportYear] = useState(() =>
      Math.max(2026, new Date().getFullYear()),
    ),
    [downloadingMonth, setDownloadingMonth] = useState<number | null>(null),
    [query, setQuery] = useState(""),
    [week, setWeek] = useState(() => mondayOfWeek(manilaDate())),
    [edit, setEdit] = useState<Post | null>(null),
    [preview, setPreview] = useState<Post | null>(null),
    [saving, setSaving] = useState(false),
    [message, setMessage] = useState(""),
    [userName, setUserName] = useState(""),
    [role, setRole] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [selectedProducts, setSelectedProducts] = useState<string[]>([]),
    [notificationsOpen, setNotificationsOpen] = useState(false),
    [currentTime, setCurrentTime] = useState(() => new Date());
  const supabase = useMemo(() => getBrowserSupabaseClient(), []);
  const isAdmin =
    role === "admin" || (!hasSupabaseConfig() && userName.startsWith("admin@"));
  const [calendarReady, setCalendarReady] = useState(false),
    [mediaReady, setMediaReady] = useState(true),
    [delayReady, setDelayReady] = useState(true);
  const [pending, setPending] = useState<string | null>(null),
    [actionError, setActionError] = useState("");
  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const [completion, setCompletion] = useState<Post | null>(null),
    [publishedLink, setPublishedLink] = useState(""),
    [delayReason, setDelayReason] = useState(""),
    [completionError, setCompletionError] = useState("");
  const completionDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (completion) completionDialog.current?.showModal();
    else completionDialog.current?.close();
  }, [completion?.id]);
  const dialog = useRef<HTMLDialogElement>(null);
  const previewDialog = useRef<HTMLDialogElement>(null);
  const authorizedFetch = async (path: string, init: RequestInit = {}) => {
    const { data } = await supabase.auth.getSession();
    const headers = new Headers(init.headers);
    if (data.session?.access_token)
      headers.set("Authorization", `Bearer ${data.session.access_token}`);
    return fetch(path, { ...init, headers });
  };
  const load = async () => {
    setLoading(true);
    try {
      if (!hasSupabaseConfig()) {
        setPosts([]);
        setError("");
        return;
      }
      const [postsResponse, teamResponse, queueResponse, reportResponse] =
        await Promise.all([
          authorizedFetch("/api/posts"),
          authorizedFetch("/api/team"),
          authorizedFetch("/api/product-queue"),
          authorizedFetch("/api/product-queue/monthly-report"),
        ]);
      setCalendarReady(postsResponse.headers.get("X-PC-Hub-Calendar") === "2");
      setMediaReady(
        postsResponse.headers.get("X-PC-Hub-Media-Migration") !== "pending",
      );
      setDelayReady(
        postsResponse.headers.get("X-PC-Hub-Delay-Migration") !== "pending",
      );
      const d = (await postsResponse.json()) as Post[] & { error?: string };
      if (!postsResponse.ok) throw Error(d.error);
      if (teamResponse.ok) {
        setStaff((await teamResponse.json()) as string[]);
        setRole(teamResponse.headers.get("X-PC-Hub-Role") ?? "");
      }
      if (queueResponse.ok) setProductQueue(await queueResponse.json());
      if (reportResponse.ok) {
        const report = (await reportResponse.json()) as {
          reports: Array<{
            id: string;
            report_month: string;
            generated_at: string;
          }>;
          items: typeof monthlyReportItems;
        };
        setMonthlyReports(report.reports);
        setMonthlyReportItems(report.items);
      }
      setPosts(d);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    supabase.auth
      .getUser()
      .then(({ data }) => setUserName(data.user?.email ?? ""));
  }, [supabase]);
  useEffect(() => {
    if (edit) dialog.current?.showModal();
    else dialog.current?.close();
  }, [edit?.id]);
  useEffect(() => {
    if (preview) previewDialog.current?.showModal();
    else previewDialog.current?.close();
  }, [preview?.id]);
  useEffect(() => {
    const context = (
      document as Document & { modelContext?: { registerTool: Function } }
    ).modelContext;
    if (!context?.registerTool) return;
    const control = new AbortController();
    try {
      Promise.resolve(
        context.registerTool(
          {
            name: "navigate_marketing_workspace",
            description:
              "Open a marketing workspace view. Does not modify records.",
            inputSchema: {
              type: "object",
              properties: { view: { type: "string", enum: sections } },
              required: ["view"],
              additionalProperties: false,
            },
            annotations: { readOnlyHint: true },
            execute: (input: { view: string }) => {
              if (!sections.includes(input.view)) throw Error("Unknown view");
              setView(input.view);
              return { view: input.view };
            },
          },
          { signal: control.signal },
        ),
      ).catch(() => {});
    } catch {}
    return () => control.abort();
  }, []);
  const end = new Date(week + "T12:00:00");
  end.setDate(end.getDate() + 6);
  const endstr = end.toISOString().slice(0, 10);
  const inWeek = posts.filter((p) => p.date >= week && p.date <= endstr);
  const filtered = inWeek.filter(
    (p) =>
      (platform === "All platforms" || p.platform === platform) &&
      (person === "All members" || p.owners.includes(person)) &&
      p.title.toLowerCase().includes(query.toLowerCase()),
  );
  const productionTasks = filtered.filter(
    (p) => !["Approved", "Published"].includes(p.workflowStatus ?? ""),
  );
  const boardPosts =
    view === "For Posting"
      ? filtered.filter(
          (p) =>
            ["Approved", "Published"].includes(p.workflowStatus ?? "") &&
            !["Scheduled", "Published"].includes(p.status),
        )
      : filtered.filter((p) => p.status === "Scheduled" && !p.completedAt);
  const published = filtered.filter((p) => p.status === "Published");
  const sum = (key: "views" | "likes" | "comments" | "shares") =>
    published.reduce((s, p) => s + (p[key] ?? 0), 0);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(week + "T12:00:00");
    d.setDate(d.getDate() + i);
    return d;
  });
  const today = manilaDate(currentTime);
  const moveWeek = (n: number) => {
    const d = new Date(week + "T12:00:00");
    d.setDate(d.getDate() + n * 7);
    setWeek(d.toISOString().slice(0, 10));
  };
  const newPost = (
    date = week,
    contentType = "Informative",
    taskPlatform = "Facebook",
    owner = accountName(userName.split("@")[0], staff),
    selfService = false,
  ) => {
    setMessage("");
    setEdit({
      id: crypto.randomUUID(),
      title: "",
      contentType,
      platform: taskPlatform,
      format: "Reel",
      owners: [owner],
      caption: "",
      date,
      assetUrl: "",
      assetType: "video",
      coverUrl: "",
      imageTwoUrl: "",
      delayReason: "",
      completedAt: null,
      postedTime: "",
      status: "Planned",
      url: "",
      views: null,
      likes: null,
      comments: null,
      shares: null,
      assignmentDate: date,
      productionDate: "",
      firstDraftDeadline: "",
      finalDeadline: "",
      firstDraftAt: "",
      finalApprovedAt: "",
      conceptProposal: "",
      workflowStatus: selfService ? "In production" : "Assigned",
      workType: "Basic static",
      difficultyPoints: 1,
      isProduction: true,
      revisionCount: 0,
      qualityScore: null,
      acceptedAt: selfService ? new Date().toISOString() : null,
      selfService,
    });
  };
  const persist = async (raw: Post) => {
    if (hasSupabaseConfig() && !calendarReady)
      throw Error(
        "Calendar saving is waiting for the live database migration and API deployment.",
      );
    const post = validatePost(raw);
    if (post.imageTwoUrl && !mediaReady)
      throw Error(
        "Run Supabase migration 009_entry_media.sql before saving Image 2.",
      );
    if (post.delayReason && !delayReady)
      throw Error(
        "Run Supabase migration 010_delay_reason.sql before saving a Reason of Delay.",
      );
    if (!hasSupabaseConfig()) {
      const updated = [...posts.filter((p) => p.id !== post.id), post];
      window.localStorage.setItem(
        "pc-hub-marketing-posts",
        JSON.stringify(updated),
      );
      setPosts(updated);
      return post;
    }
    const r = await authorizedFetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(post),
    });
    const d = (await r.json()) as Post & { error?: string };
    if (!r.ok) throw Error(d.error ?? "Unable to save entry.");
    if (
      (post.assetUrl &&
        (d.assetUrl !== post.assetUrl ||
          d.coverUrl !== post.coverUrl ||
          d.imageTwoUrl !== post.imageTwoUrl)) ||
      Boolean(d.completedAt) !== Boolean(post.completedAt)
    )
      throw Error(
        "The live API needs the calendar update before it can save media and completion.",
      );
    setPosts((prev) => [...prev.filter((p) => p.id !== d.id), d]);
    if (d.productQueueId) {
      const queueStatus =
        d.workflowStatus === "Denied"
          ? "Denied"
          : d.status === "Published"
            ? "Published"
            : d.status === "Scheduled"
              ? "Scheduled"
              : d.workflowStatus === "Approved"
                ? "For posting"
                : "For production";
      setProductQueue((items) =>
        items.map((item) =>
          item.id === d.productQueueId
            ? { ...item, status: queueStatus }
            : item,
        ),
      );
    }
    return d;
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    setSaving(true);
    setMessage("");
    try {
      await persist(edit);
      setEdit(null);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const updatePostingTime = async (post: Post, postedTime: string) => {
    if (pending) return;
    setPending(post.id);
    try {
      await persist({ ...post, postedTime });
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setPending(null);
    }
  };
  const markScheduled = async (post: Post) => {
    if (pending) return;
    if (!post.postedTime) {
      window.alert("Set a posting time before scheduling this post.");
      return;
    }
    setPending(post.id);
    try {
      await persist({ ...post, status: "Scheduled" });
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setPending(null);
    }
  };
  const submitPublished = (post: Post) => {
    if (pending) return;
    setCompletion(post);
    setPublishedLink(post.url ?? "");
    setDelayReason(post.delayReason ?? "");
    setCompletionError("");
  };
  const acceptTask = async (post: Post) => {
    if (pending) return;
    setPending(post.id);
    try {
      await persist({ ...post, workflowStatus: "In production" });
      setPreview(null);
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setPending(null);
    }
  };
  const importProducts = async () => {
    const pasted = window.prompt(
      "Paste product lines. Separate each product with a blank line.",
    );
    if (!pasted?.trim()) return;
    const products = pasted
      .split(/\r?\n\s*\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const response = await authorizedFetch("/api/product-queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "import", products }),
    });
    const data = (await response.json()) as {
      error?: string;
      skipped?: number;
    };
    if (!response.ok) {
      window.alert(data.error ?? "Unable to add products.");
      return;
    }
    await load();
    if (data.skipped)
      window.alert(`${data.skipped} duplicate product(s) were skipped.`);
  };
  const removeDuplicateProducts = async () => {
    if (
      !window.confirm(
        "Remove duplicate Available products and keep the first entry?",
      )
    )
      return;
    const response = await authorizedFetch("/api/product-queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove-duplicates" }),
    });
    const data = (await response.json()) as {
      error?: string;
      removed?: number;
    };
    if (!response.ok) {
      window.alert(data.error ?? "Unable to remove duplicate products.");
      return;
    }
    setSelectedProducts([]);
    await load();
    window.alert(`${data.removed ?? 0} duplicate product(s) removed.`);
  };
  const deleteSelectedProducts = async () => {
    if (!selectedProducts.length) return;
    if (
      !window.confirm(
        `Delete ${selectedProducts.length} selected Available product(s)?`,
      )
    )
      return;
    const response = await authorizedFetch("/api/product-queue", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedProducts }),
    });
    const data = (await response.json()) as {
      error?: string;
      removed?: number;
    };
    if (!response.ok) {
      window.alert(data.error ?? "Unable to delete selected products.");
      return;
    }
    setSelectedProducts([]);
    await load();
    window.alert(`${data.removed ?? 0} product(s) deleted.`);
  };
  const acceptProduct = async (id: string) => {
    const response = await authorizedFetch("/api/product-queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "accept", id }),
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      window.alert(data.error ?? "Unable to accept product.");
      return;
    }
    await load();
    setView("Production Tracking");
  };
  const markProductPosted = async (id: string) => {
    const postedAt = window.prompt("Date posted (YYYY-MM-DD)", manilaDate());
    if (!postedAt) return;
    const postedUrl = window.prompt(
      "Facebook link (optional — leave blank if not available)",
    );
    if (postedUrl === null) return;
    const response = await authorizedFetch("/api/product-queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "mark-posted",
        id,
        postedAt,
        postedUrl,
      }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      window.alert(data.error ?? "Unable to mark this product as posted.");
      return;
    }
    await load();
  };
  const generateMonthlyReport = async () => {
    const now = new Date(`${manilaDate()}T12:00:00`);
    now.setMonth(now.getMonth() - 1);
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    const month = window.prompt(
      "Month to archive (use the first day, YYYY-MM-01)",
      defaultMonth,
    );
    if (!month) return;
    const response = await authorizedFetch(
      "/api/product-queue/monthly-report",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month }),
      },
    );
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      window.alert(data.error ?? "Unable to generate the monthly report.");
      return;
    }
    await load();
    setView("Monthly Report");
  };
  const downloadMonthlyReport = async (month: number) => {
    setDownloadingMonth(month);
    try {
      const response = await authorizedFetch(
        `/api/reports/monthly?year=${reportYear}&month=${month}`,
      );
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw Error(data.error ?? "Unable to download the report.");
      }
      const blob = await response.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `PC-Hub-Marketing-${reportYear}-${String(month).padStart(2, "0")}.xls`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(link.href);
    } catch (error) {
      window.alert((error as Error).message);
    } finally {
      setDownloadingMonth(null);
    }
  };
  const requiresDelay = completion
    ? completion.date <= daysBefore(today, 2)
    : false;
  const confirmDone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completion || pending) return;
    if (requiresDelay && !delayReason.trim()) {
      setCompletionError("Enter the Reason of Delay for this late post.");
      return;
    }
    setPending(completion.id);
    setCompletionError("");
    try {
      await persist({
        ...completion,
        url: publishedLink.trim(),
        delayReason: delayReason.trim(),
        status: "Published",
        completedAt: new Date().toISOString(),
      });
      setCompletion(null);
    } catch (e) {
      setCompletionError((e as Error).message);
    } finally {
      setPending(null);
    }
  };
  const openPost = (p: Post) => {
    const canEditProduction =
      p.owners.includes(accountName(userName.split("@")[0], staff)) &&
      ["In production", "Revision"].includes(p.workflowStatus ?? "");
    if (!isAdmin && !canEditProduction) {
      openPreview(p);
      return;
    }
    setMessage("");
    setEdit({ ...p, owners: [...p.owners] });
  };
  const openPreview = (p: Post) => setPreview({ ...p, owners: [...p.owners] });
  const readOnly =
    posts.some((p) => p.id === edit?.id) &&
    !isAdmin &&
    !(
      edit?.owners.includes(accountName(userName.split("@")[0], staff)) &&
      ["In production", "Revision"].includes(edit.workflowStatus ?? "")
    );
  const range =
    days[0].toLocaleDateString("en", { month: "short", day: "numeric" }) +
    " – " +
    end.toLocaleDateString("en", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const overduePosts = posts.filter((post) => {
    if (post.status === "Published") return false;
    const due = new Date(`${post.date}T${post.postedTime || "23:59"}:00`);
    return due < currentTime;
  });
  const memberKpi = (name: string) => teamKpi(posts, name, week);
  const removePost = async (p: Post) => {
    if (!window.confirm(`Delete “${p.title}”?`)) return;
    try {
      const r = await authorizedFetch(
        `/api/posts?id=${encodeURIComponent(p.id)}`,
        { method: "DELETE" },
      );
      if (!r.ok) {
        const d = (await r.json()) as { error?: string };
        throw Error(d.error);
      }
      setPosts((prev) => prev.filter((x) => x.id !== p.id));
      setSelected((prev) => prev.filter((id) => id !== p.id));
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const deleteSelected = async () => {
    if (
      !selected.length ||
      !window.confirm(`Delete ${selected.length} selected posts?`)
    )
      return;
    try {
      const results = await Promise.all(
        selected.map((id) =>
          authorizedFetch(`/api/posts?id=${encodeURIComponent(id)}`, {
            method: "DELETE",
          }),
        ),
      );
      const failed = results.find((r) => !r.ok);
      if (failed) {
        const d = (await failed.json()) as { error?: string };
        throw Error(d.error);
      }
      setPosts((prev) => prev.filter((p) => !selected.includes(p.id)));
      setSelected([]);
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const addStaff = async () => {
    const name = window.prompt("Staff name");
    if (!name?.trim()) return;
    try {
      const r = await authorizedFetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const d = (await r.json()) as { name?: string; error?: string };
      if (!r.ok) throw Error(d.error);
      setStaff((prev) => [...prev, d.name!].sort());
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const removeStaff = async (name: string) => {
    if (
      !window.confirm(
        `Remove ${name} from the team? Existing post records will remain.`,
      )
    )
      return;
    try {
      const r = await authorizedFetch(
        `/api/team?name=${encodeURIComponent(name)}`,
        { method: "DELETE" },
      );
      if (!r.ok) {
        const d = (await r.json()) as { error?: string };
        throw Error(d.error);
      }
      setStaff((prev) => prev.filter((x) => x !== name));
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const table = (rows: Post[]) => (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            {isAdmin && (
              <th>
                <input
                  aria-label="Select all posts"
                  type="checkbox"
                  checked={
                    rows.length > 0 &&
                    rows.every((p) => selected.includes(p.id))
                  }
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...new Set([...selected, ...rows.map((p) => p.id)])]
                        : selected.filter(
                            (id) => !rows.some((p) => p.id === id),
                          ),
                    )
                  }
                />
              </th>
            )}
            <th>PLATFORM</th>
            <th>DATE & TIME</th>
            <th>TYPE</th>
            <th>CONTENT</th>
            <th>POSTED BY</th>
            <th>STATUS</th>
            {view === "Production Tracking" && (
              <>
                <th>ADMIN ACTION</th>
                <th>ADMIN NOTES</th>
              </>
            )}
            {isAdmin && <th>ACTIONS</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} onClick={() => openPost(p)}>
              {isAdmin && (
                <td>
                  <input
                    aria-label={`Select ${p.title}`}
                    type="checkbox"
                    checked={selected.includes(p.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      setSelected((prev) =>
                        e.target.checked
                          ? [...prev, p.id]
                          : prev.filter((id) => id !== p.id),
                      )
                    }
                  />
                </td>
              )}
              <td>
                <span className="inline">
                  <Platform name={p.platform} />
                  {p.platform}
                </span>
              </td>
              <td>
                {new Date(p.date + "T12:00:00").toLocaleDateString("en", {
                  month: "short",
                  day: "numeric",
                })}
                {p.postedTime && <small>{clockTime(p.postedTime)}</small>}
              </td>
              <td>{p.contentType}</td>
              <td>
                <button
                  className="titlebutton"
                  onClick={(e) => {
                    e.stopPropagation();
                    openPost(p);
                  }}
                >
                  {p.title}
                </button>
                <small>{p.format}</small>
              </td>
              <td>
                <span className="avatars">
                  {p.owners.map((n) => (
                    <Avatar key={n} name={n} />
                  ))}
                </span>
                <small>{p.owners.join(", ")}</small>
              </td>
              <td>
                <span
                  className={
                    "badge " + p.status.toLowerCase().replaceAll(" ", "-")
                  }
                >
                  {p.status}
                </span>
              </td>
              {view === "Production Tracking" && (
                <>
                  <td>
                    {p.workflowStatus === "Revision"
                      ? "For revision"
                      : (p.workflowStatus ?? "Assigned")}
                  </td>
                  <td>
                    <small>{p.adminNotes || "—"}</small>
                  </td>
                </>
              )}
              {isAdmin && (
                <td>
                  <span className="admin-actions">
                    <button
                      className="secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        openPost(p);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        removePost(p);
                      }}
                    >
                      Delete
                    </button>
                  </span>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <div className="empty">
          No posts in this view. Add a post to start monitoring.
        </div>
      )}
    </div>
  );
  return (
    <div className="shell">
      <aside>
        <a className="brand" href="/" aria-label="PC Hub">
          <span className="pchub-logo" />
        </a>
        <div className="workspace">
          <span className="workspaceicon">M</span>
          <div>
            Digital Marketing<small>PC Hub Philippines</small>
          </div>
        </div>
        <p className="navlabel">WORKSPACE</p>
        <nav>
          {sections.map((s, i) => {
            return (
              <button
                key={s}
                className={view === s ? "active" : ""}
                onClick={() => {
                  setView(s);
                  setQuery("");
                }}
              >
                <span className="navemoji" aria-hidden="true">
                  {navEmojis[i]}
                </span>
                {s}
                {s === "Posting Monitoring" && (
                  <span className="navcount">{posts.length}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="sidebottom">
          <div className="sidecallout">
            <span className="tinylabel">ONE TEAM. ONE WORKSPACE.</span>
            <p>
              Good content starts
              <br />
              with a clear plan.
            </p>
            <span className="avatars">
              {staff.map((n) => (
                <Avatar name={n} key={n} />
              ))}
            </span>
            <small>3 marketing teammates</small>
          </div>
          <div className="profile">
            <span className="profileicon">PC</span>
            <div>
              Marketing Team<small>PC Hub workspace</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="main">
        <header>
          <span className="breadcrumb">
            Workspace <span>/</span> <strong>{view}</strong>
          </span>
          <div className="headerend">
            <time className="workspace-clock" suppressHydrationWarning>
              {currentTime.toLocaleTimeString("en-US", {
                timeZone: "Asia/Manila",
                hour: "numeric",
                minute: "2-digit",
                hour12: true,
              })}
              <small>Manila · UTC+8</small>
            </time>
            <span className="signed-user" title={userName}>
              {userName}
            </span>
            <span className={isAdmin ? "access-role admin" : "access-role"}>
              {isAdmin ? "Admin" : "Editor"}
            </span>
            <div className="notificationwrap">
              <button
                className="notificationbutton"
                onClick={() => setNotificationsOpen((open) => !open)}
                aria-label={`${overduePosts.length} overdue post alerts`}
                aria-expanded={notificationsOpen}
              >
                <Bell size={18} />
                {overduePosts.length > 0 && <span>{overduePosts.length}</span>}
              </button>
              {notificationsOpen && (
                <div className="notificationpanel">
                  <div>
                    <strong>Posting alerts</strong>
                    <button
                      aria-label="Close alerts"
                      onClick={() => setNotificationsOpen(false)}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  {overduePosts.length ? (
                    overduePosts.map((post) => (
                      <button
                        className="notificationitem"
                        key={post.id}
                        onClick={() => {
                          setNotificationsOpen(false);
                          openPost(post);
                        }}
                      >
                        <strong>{post.title}</strong>
                        <span>
                          {post.platform} · Due {post.date}
                          {post.postedTime ? ` at ${post.postedTime}` : ""}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p>All scheduled posts are on time.</p>
                  )}
                </div>
              )}
            </div>
            <button
              className="logout"
              onClick={async () => {
                await supabase.auth.signOut();
                window.location.assign("/login");
              }}
            >
              <LogOut size={16} /> Logout
            </button>
            <span className="profileicon">PC</span>
          </div>
        </header>
        <main>
          <div className="heading">
            <div>
              <div className="eyebrow">PC HUB / DIGITAL MARKETING</div>
              <h1>
                {view === "Overview" ? "Your marketing, in one place." : view}
              </h1>
              <p>
                {view === "Overview"
                  ? "Plan the content. Keep the team aligned. Track what matters."
                  : view === "Production Tracking"
                    ? "Admin assigns work and deadlines; editors accept their own tasks."
                    : view === "Monthly Report"
                      ? "Archived product actuals, including pending work and the time taken to post."
                      : view === "For Posting"
                        ? "Approved work awaits an admin posting date, time, and schedule."
                        : view === "Calendar"
                          ? "Scheduled posts only. Published work stays in analytics and history."
                          : view === "Analytics"
                            ? "Performance from published posts and manually recorded metrics."
                            : view === "Team KPI"
                              ? "Weekly delivery against each teammate’s assigned posts."
                              : "Keep every post moving from the plan to publication."}
              </p>
            </div>
          </div>
          <div className="toolbar">
            <div className="weekpicker">
              <CalendarDays size={17} />
              <span>{range}</span>
              <button aria-label="Previous week" onClick={() => moveWeek(-1)}>
                <ChevronLeft size={16} />
              </button>
              <button aria-label="Next week" onClick={() => moveWeek(1)}>
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="filters">
              {view !== "Team KPI" && (
                <>
                  <select
                    aria-label="Platform filter"
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                  >
                    {["All platforms", "Facebook", "TikTok", "Instagram"].map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                  <select
                    aria-label="Member filter"
                    value={person}
                    onChange={(e) => setPerson(e.target.value)}
                  >
                    {["All members", ...staff].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </>
              )}
              <button
                className="refresh"
                aria-label="Refresh workspace"
                onClick={load}
              >
                <RefreshCw size={17} />
              </button>
            </div>
          </div>
          {actionError && (
            <div className="error" role="alert">
              {actionError}
            </div>
          )}
          {error ? (
            <div className="error">
              {error} <button onClick={load}>Retry</button>
            </div>
          ) : loading ? (
            <div className="empty">Loading shared workspace…</div>
          ) : (
            <>
              {view === "Overview" && (
                <>
                  <div className="quickgrid">
                    {["Production Tracking", "For Posting", "Calendar"].map(
                      (s, i) => {
                        const Icon = icons[sections.indexOf(s)];
                        return (
                          <button
                            className={"quick q" + i}
                            key={s}
                            onClick={() => setView(s)}
                          >
                            <div className="quicktop">
                              <span className="quickicon">
                                <Icon size={21} />
                              </span>
                              <ArrowUpRight size={18} />
                            </div>
                            <h3>{s}</h3>
                            <div className="quickvalue">
                              {i === 0
                                ? productionTasks.length
                                : i === 1
                                  ? boardPosts.length
                                  : filtered.filter(
                                      (p) => p.status === "Scheduled",
                                    ).length}
                              <small>
                                {
                                  [
                                    "active production tasks",
                                    "approved posts awaiting schedule",
                                    "scheduled posts",
                                  ][i]
                                }
                              </small>
                            </div>
                            <div className="quickfoot">
                              {
                                [
                                  "Plan, link assets and mark Done",
                                  "Understand your performance",
                                  "Make every contribution count",
                                ][i]
                              }{" "}
                              <ArrowRight size={15} />
                            </div>
                          </button>
                        );
                      },
                    )}
                  </div>
                  <div className="twocol">
                    <section className="panel">
                      <div className="sectionhead">
                        <div>
                          <h2>Latest published posts</h2>
                          <p>Your most recent recorded content, by platform</p>
                        </div>
                        <span className="pill">Manual tracking</span>
                      </div>
                      <div className="latestgrid">
                        {["Facebook", "TikTok", "Instagram"].map((channel) => {
                          const latest = posts
                            .filter(
                              (p) =>
                                p.platform === channel &&
                                p.status === "Published",
                            )
                            .sort((a, b) => b.date.localeCompare(a.date))[0];
                          return (
                            <div className="channelcard" key={channel}>
                              <div className="channelhead">
                                <span className="inline">
                                  <Platform name={channel} />
                                  <strong>{channel}</strong>
                                </span>
                                <span className="muted">
                                  {channel === "Facebook"
                                    ? "@pchub"
                                    : "Handle pending"}
                                </span>
                              </div>
                              {latest ? (
                                <>
                                  <h3>{latest.title}</h3>
                                  <p>
                                    {latest.date} · {latest.owners.join(", ")}
                                  </p>
                                  <a
                                    className="textlink"
                                    href={latest.url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    View post <ArrowUpRight size={15} />
                                  </a>
                                </>
                              ) : (
                                <div className="channelblank">
                                  <Clapperboard size={27} />
                                  <strong>No published posts yet</strong>
                                  <p>
                                    Add a post link once your content is live.
                                  </p>
                                </div>
                              )}
                              <div className="channelmeta">
                                <span>Automatic sync not connected</span>
                                {channel === "Facebook" && (
                                  <a
                                    href="https://www.facebook.com/pchub"
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label="Open PC Hub Facebook page"
                                  >
                                    <ArrowUpRight size={16} />
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                    <section className="panel teammini">
                      <div className="sectionhead">
                        <div>
                          <h2>Team pulse</h2>
                          <p>Completed calendar tasks this week</p>
                        </div>
                        <Users size={19} />
                      </div>
                      <div className="pulse-entries">
                        {inWeek
                          .filter((p) => p.completedAt)
                          .map((p) => (
                            <div className="pulse-entry" key={p.id}>
                              <Check size={16} />
                              <div>
                                <strong>{p.title}</strong>
                                <small>
                                  {p.owners.join(", ")} ·{" "}
                                  {new Date(p.completedAt!).toLocaleDateString(
                                    "en-PH",
                                    { timeZone: "Asia/Manila" },
                                  )}
                                </small>
                                <AssetLinks
                                  url={p.assetUrl}
                                  kind={p.assetType}
                                  label="asset"
                                />
                              </div>
                            </div>
                          ))}
                        {!inWeek.some((p) => p.completedAt) && (
                          <p>
                            No completed tasks yet. Mark an entry Done in
                            Calendar.
                          </p>
                        )}
                      </div>
                      {staff.map((name) => {
                        const assigned = inWeek.filter((p) =>
                          p.owners.includes(name),
                        );
                        const k = {
                          assigned: assigned.length,
                          done: assigned.filter((p) => p.completedAt).length,
                        };
                        return (
                          <div className="member" key={name}>
                            <div className="memberrow">
                              <span className="inline">
                                <Avatar name={name} />
                                <strong>{name}</strong>
                              </span>
                              <span>
                                {k.done}
                                <span className="muted"> / {k.assigned}</span>
                              </span>
                            </div>
                            <div className="progress">
                              <span
                                style={{
                                  width:
                                    (k.assigned
                                      ? (k.done / k.assigned) * 100
                                      : 0) + "%",
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                      <button
                        className="textlink"
                        onClick={() => setView("Team KPI")}
                      >
                        View team performance <ArrowRight size={16} />
                      </button>
                    </section>
                  </div>
                  <section className="panel">
                    <div className="sectionhead">
                      <div>
                        <h2>
                          On the content board{" "}
                          <span className="count">
                            {
                              filtered.filter((p) => p.status !== "Published")
                                .length
                            }
                          </span>
                        </h2>
                        <p>Upcoming work from your weekly plan</p>
                      </div>
                      <button
                        className="textlink"
                        onClick={() => setView("Calendar")}
                      >
                        View all posts <ArrowRight size={16} />
                      </button>
                    </div>
                    {table(
                      filtered
                        .filter((p) => p.status !== "Published")
                        .sort((a, b) => a.date.localeCompare(b.date))
                        .slice(0, 5),
                    )}
                  </section>
                </>
              )}
              {view === "Product List" && (
                <section className="panel">
                  <div className="sectionhead">
                    <div>
                      <h2>
                        Products for posting{" "}
                        <span className="count">{productQueue.length}</span>
                      </h2>
                      <p>
                        Admin pastes product lines here. An editor accepts one
                        to create its production task.
                      </p>
                    </div>
                    {isAdmin && (
                      <span className="admin-actions">
                        <button
                          className="secondary"
                          onClick={() => void removeDuplicateProducts()}
                        >
                          Remove duplicates
                        </button>
                        <button
                          className="secondary"
                          disabled={!selectedProducts.length}
                          onClick={() => void deleteSelectedProducts()}
                        >
                          Delete selected ({selectedProducts.length})
                        </button>
                        <button className="primary" onClick={importProducts}>
                          <Plus size={18} /> Add product list
                        </button>
                      </span>
                    )}
                  </div>
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          {isAdmin && (
                            <th>
                              <input
                                aria-label="Select all available products"
                                type="checkbox"
                                checked={
                                  productQueue.filter(
                                    (item) => item.status === "Available",
                                  ).length > 0 &&
                                  productQueue
                                    .filter(
                                      (item) => item.status === "Available",
                                    )
                                    .every((item) =>
                                      selectedProducts.includes(item.id),
                                    )
                                }
                                onChange={(event) =>
                                  setSelectedProducts(
                                    event.target.checked
                                      ? productQueue
                                          .filter(
                                            (item) =>
                                              item.status === "Available",
                                          )
                                          .map((item) => item.id)
                                      : [],
                                  )
                                }
                              />
                            </th>
                          )}
                          <th>PRODUCT</th>
                          <th>ENTRY DATE</th>
                          <th>ASSIGNED TO</th>
                          <th>STATUS</th>
                          <th>ADMIN TASK</th>
                          <th aria-label="Action" />
                        </tr>
                      </thead>
                      <tbody>
                        {productQueue.map((item) => {
                          const task = posts.find(
                            (post) => post.productQueueId === item.id,
                          );
                          const canSubmitPublished =
                            isAdmin &&
                            Boolean(task) &&
                            ["Scheduled", "Posted"].includes(item.status);
                          return (
                            <tr key={item.id}>
                              {isAdmin && (
                                <td>
                                  {item.status === "Available" && (
                                    <input
                                      aria-label={`Select ${item.product_text}`}
                                      type="checkbox"
                                      checked={selectedProducts.includes(
                                        item.id,
                                      )}
                                      onChange={(event) =>
                                        setSelectedProducts((current) =>
                                          event.target.checked
                                            ? [...current, item.id]
                                            : current.filter(
                                                (id) => id !== item.id,
                                              ),
                                        )
                                      }
                                    />
                                  )}
                                </td>
                              )}
                              <td>{item.product_text}</td>
                              <td>
                                {new Date(item.created_at).toLocaleDateString(
                                  "en-PH",
                                  { timeZone: "Asia/Manila" },
                                )}
                              </td>
                              <td>{item.accepted_by ?? "—"}</td>
                              <td>
                                <span
                                  className={
                                    "badge " +
                                    item.status
                                      .toLowerCase()
                                      .replaceAll(" ", "-")
                                  }
                                >
                                  {item.status}
                                </span>
                              </td>
                              <td>
                                {item.status === "Posted"
                                  ? "Review Facebook link"
                                  : (task?.workflowStatus ??
                                    (item.status === "Available"
                                      ? "Waiting for editor"
                                      : "—"))}
                              </td>
                              <td>
                                {item.status === "Available" && (
                                  <button
                                    className="secondary"
                                    onClick={() => void acceptProduct(item.id)}
                                  >
                                    {isAdmin ? "Post product" : "Accept"}
                                  </button>
                                )}
                                {canSubmitPublished && (
                                  <button
                                    className="secondary"
                                    onClick={() => submitPublished(task!)}
                                  >
                                    Submit published post
                                  </button>
                                )}
                                {item.status === "Scheduled" && !isAdmin && (
                                  <span className="muted">
                                    Waiting for admin to publish
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {!productQueue.length && (
                      <div className="empty">No products added yet.</div>
                    )}
                  </div>
                </section>
              )}
              {view === "Production Tracking" && (
                <section className="panel employee-posting-tool">
                  <div className="sectionhead">
                    <div>
                      <h2>Employee Posting Tool</h2>
                      <p>
                        Start a non-product post, fill in the details, and it
                        will appear in Production Tracking.
                      </p>
                    </div>
                    <span className="pill">
                      {isAdmin ? "Admin assignment" : "My production task"}
                    </span>
                  </div>
                  <div className="employee-tool-fields">
                    <label>
                      What are you posting?
                      <select
                        value={taskCategory}
                        onChange={(event) =>
                          setTaskCategory(event.target.value)
                        }
                      >
                        {contentTypes.map((category) => (
                          <option key={category}>{category}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Platform
                      <select
                        value={taskPlatform}
                        onChange={(event) =>
                          setTaskPlatform(event.target.value)
                        }
                      >
                        {["Facebook", "TikTok", "Instagram"].map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    </label>
                    {isAdmin && (
                      <label>
                        Assigned editor
                        <select
                          value={taskOwner || staff[0] || ""}
                          onChange={(event) => setTaskOwner(event.target.value)}
                        >
                          {staff.map((name) => (
                            <option key={name}>{name}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    <button
                      className="primary"
                      disabled={
                        loading || !!error || (isAdmin && !staff.length)
                      }
                      onClick={() =>
                        newPost(
                          week,
                          taskCategory,
                          taskPlatform,
                          isAdmin
                            ? taskOwner || staff[0]
                            : accountName(userName.split("@")[0], staff),
                          !isAdmin,
                        )
                      }
                    >
                      <Plus size={18} />{" "}
                      {isAdmin ? "Generate task" : "Create my task"}
                    </button>
                  </div>
                </section>
              )}
              {view === "Monthly Report" && (
                <section className="panel">
                  <div className="sectionhead">
                    <div>
                      <h2>
                        Product actuals{" "}
                        <span className="count">
                          {monthlyReportItems.length}
                        </span>
                      </h2>
                      <p>
                        {monthlyReports[0]
                          ? `Archived ${new Date(`${monthlyReports[0].report_month}T12:00:00`).toLocaleDateString("en-PH", { month: "long", year: "numeric" })}`
                          : "No monthly report has been generated yet."}
                      </p>
                    </div>
                    <span className="pill">7-day target</span>
                  </div>
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>PRODUCT</th>
                          <th>ASSIGNED TO</th>
                          <th>STATUS</th>
                          <th>DATE POSTED</th>
                          <th>DATE PUBLISHED</th>
                          <th>DAYS TO POST</th>
                          <th>FACEBOOK LINK</th>
                          <th>ADMIN TASK</th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyReportItems.map((item) => (
                          <tr key={item.id}>
                            <td>{item.product_text}</td>
                            <td>{item.assigned_to ?? "—"}</td>
                            <td>
                              <span
                                className={
                                  "badge " +
                                  item.status.toLowerCase().replaceAll(" ", "-")
                                }
                              >
                                {item.status}
                              </span>
                            </td>
                            <td>
                              {item.date_posted
                                ? new Date(item.date_posted).toLocaleDateString(
                                    "en-PH",
                                    { timeZone: "Asia/Manila" },
                                  )
                                : "—"}
                            </td>
                            <td>
                              {item.date_published
                                ? new Date(
                                    item.date_published,
                                  ).toLocaleDateString("en-PH", {
                                    timeZone: "Asia/Manila",
                                  })
                                : "—"}
                            </td>
                            <td>
                              <span
                                className={item.is_overdue ? "overdue" : ""}
                              >
                                {item.days_to_post} days
                              </span>
                            </td>
                            <td>
                              {item.facebook_url ? (
                                <a
                                  className="textlink"
                                  href={item.facebook_url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Facebook link
                                </a>
                              ) : (
                                "Not available"
                              )}
                            </td>
                            <td>{item.admin_task || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!monthlyReportItems.length && (
                      <div className="empty">
                        Generate the report after month-end to archive the
                        Product List.
                      </div>
                    )}
                  </div>
                </section>
              )}
              {view === "Production Tracking" && (
                <section className="panel">
                  <div className="sectionhead">
                    <div>
                      <h2>
                        Production tasks{" "}
                        <span className="count">{productionTasks.length}</span>
                      </h2>
                      <p>
                        Admin assigns the editor and deadlines; an assigned
                        editor accepts the task before work starts.
                      </p>
                    </div>
                  </div>
                  {table(
                    productionTasks.sort((a, b) =>
                      (a.finalDeadline || a.date).localeCompare(
                        b.finalDeadline || b.date,
                      ),
                    ),
                  )}
                </section>
              )}
              {(view === "Calendar" || view === "For Posting") && (
                <>
                  {view === "Calendar" && isAdmin && (
                    <details className="panel">
                      <summary>Manage entries</summary>
                      <button
                        className="secondary"
                        disabled={!selected.length}
                        onClick={deleteSelected}
                      >
                        Delete selected ({selected.length})
                      </button>
                      {table(filtered)}
                    </details>
                  )}
                  {hasSupabaseConfig() && !calendarReady && (
                    <div className="notice" role="status">
                      Calendar asset saving will be available after the live
                      database and API update.
                    </div>
                  )}
                  {view === "For Posting" && (
                    <div className="notice published-workspace-note">
                      <Link2 size={18} />
                      <div>
                        <strong>For Posting</strong>
                        <span>
                          Approved work appears here for an admin to choose the
                          posting date, time, and schedule.
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="calendarlegend">
                    <span>
                      {view === "For Posting" ? "FOR POSTING" : "CONTENT PLAN"}
                    </span>
                    {staff.map((n) => (
                      <span className="inline" key={n}>
                        <Avatar name={n} />
                        {n}
                      </span>
                    ))}
                  </div>
                  <div className="calendarscroll">
                    <div className="calendar">
                      {days.map((d) => {
                        const date = d.toISOString().slice(0, 10);
                        return (
                          <section className="day" key={date}>
                            {view === "Calendar" && (
                              <button
                                className="day-add"
                                onClick={() => newPost(date)}
                                disabled={!isAdmin && date < today}
                                title={
                                  !isAdmin && date < today
                                    ? "Staff cannot add entries to past dates (Manila time)."
                                    : undefined
                                }
                                aria-label={`Add entry for ${date}`}
                              >
                                + Add entry
                              </button>
                            )}
                            <div className="dayhead">
                              <span>
                                {d.toLocaleDateString("en", {
                                  weekday: "short",
                                })}
                              </span>
                              <strong>{d.getDate()}</strong>
                            </div>
                            {boardPosts
                              .filter((p) => p.date === date)
                              .sort((a, b) =>
                                (a.postedTime || "99:99").localeCompare(
                                  b.postedTime || "99:99",
                                ),
                              )
                              .map((p) => (
                                <article
                                  tabIndex={0}
                                  aria-label={`Open ${p.title}`}
                                  onClick={() => openPreview(p)}
                                  onKeyDown={(e) => {
                                    if (
                                      e.target === e.currentTarget &&
                                      (e.key === "Enter" || e.key === " ")
                                    ) {
                                      e.preventDefault();
                                      openPreview(p);
                                    }
                                  }}
                                  className={
                                    "calendarpost " +
                                    (p.owners.length === 1
                                      ? p.owners[0].toLowerCase()
                                      : "team")
                                  }
                                  key={p.id}
                                >
                                  <div className="calendarpost-top">
                                    <span className="inline">
                                      <Platform name={p.platform} />
                                      <small>{p.format}</small>
                                    </span>
                                    <span
                                      className={
                                        "calendar-status " +
                                        p.status
                                          .toLowerCase()
                                          .replaceAll(" ", "-")
                                      }
                                    >
                                      {p.status}
                                    </span>
                                  </div>
                                  <strong>{p.title}</strong>
                                  <span>
                                    {p.owners.length === 3
                                      ? "Team"
                                      : p.owners.join(" & ")}
                                  </span>
                                  <div
                                    className="calendar-time"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <small>
                                      {p.status === "Scheduled"
                                        ? p.postedTime
                                          ? "Scheduled for " +
                                            clockTime(p.postedTime)
                                          : "Scheduled"
                                        : p.publishedAt
                                          ? "Published " +
                                            manilaTimestamp(p.publishedAt)
                                          : p.postedTime
                                            ? "Posting time " +
                                              clockTime(p.postedTime)
                                            : p.createdAt
                                              ? "Added " +
                                                manilaTimestamp(p.createdAt)
                                              : ""}
                                    </small>
                                    {view === "For Posting" && isAdmin && (
                                      <label>
                                        Posting time
                                        <input
                                          aria-label={`Posting time for ${p.title}`}
                                          type="time"
                                          value={p.postedTime}
                                          disabled={!!pending}
                                          onChange={(e) =>
                                            void updatePostingTime(
                                              p,
                                              e.target.value,
                                            )
                                          }
                                        />
                                      </label>
                                    )}
                                  </div>
                                  {p.assetUrl && (
                                    <small>
                                      📎{" "}
                                      {p.assetType === "video"
                                        ? "Video"
                                        : "Image"}
                                      {p.coverUrl ? " + cover" : ""} · Click to
                                      preview
                                    </small>
                                  )}
                                  {p.completedAt ? (
                                    <button
                                      className="done-button is-done"
                                      disabled
                                    >
                                      DONE
                                    </button>
                                  ) : view === "For Posting" && isAdmin ? (
                                    <button
                                      className="done-button publish-button"
                                      disabled={!!pending}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void markScheduled(p);
                                      }}
                                    >
                                      Schedule post
                                    </button>
                                  ) : view === "For Posting" ? (
                                    <button
                                      className="done-button is-scheduled"
                                      disabled
                                      title="Only an admin can schedule a post"
                                    >
                                      ADMIN SCHEDULES
                                    </button>
                                  ) : isAdmin && !p.productQueueId ? (
                                    <button
                                      className="done-button publish-button"
                                      disabled={!!pending}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        submitPublished(p);
                                      }}
                                    >
                                      Mark published
                                    </button>
                                  ) : p.productQueueId ? (
                                    <button
                                      className="done-button is-scheduled"
                                      disabled
                                      title="Submit the live product link from Product List"
                                    >
                                      PRODUCT LIST PUBLISH
                                    </button>
                                  ) : (
                                    <button
                                      className="done-button is-scheduled"
                                      disabled
                                    >
                                      SCHEDULED
                                    </button>
                                  )}
                                </article>
                              ))}
                            {!boardPosts.some((p) => p.date === date) && (
                              <p className="dayempty">
                                {view === "For Posting"
                                  ? "No approved posts awaiting a schedule"
                                  : "No scheduled posts"}
                              </p>
                            )}
                            {week === "2026-09-21" &&
                              [
                                "2026-09-21",
                                "2026-09-23",
                                "2026-09-25",
                              ].includes(date) && (
                                <div className="off">
                                  {date.endsWith("21")
                                    ? "Elijah off"
                                    : date.endsWith("23")
                                      ? "Diana off*"
                                      : "Reg off"}
                                </div>
                              )}
                          </section>
                        );
                      })}
                    </div>
                  </div>
                  <div className="plannotes">
                    <strong>From the weekly plan</strong>
                    <p>
                      Main output: same-day shoot and edit. Product showcases
                      depend on product availability: montage, PC building, new
                      arrivals, unboxing, customer builds and before/after
                      setups. Static posts depend on SKU releases and
                      informative content.
                    </p>
                    <small>
                      Main output is mapped to TikTok; unspecified owners are
                      assigned to Team. September 21–27 uses 2026. *Diana
                      appears in the reference’s off-day notes but is not
                      included in the three-person team.
                    </small>
                  </div>
                </>
              )}
              {view === "Analytics" && (
                <>
                  <div className="notice">
                    <Link2 size={18} />
                    <div>
                      <strong>
                        Manual analytics · automatic sync not connected
                      </strong>
                      <span>
                        Record metrics on published posts. Missing values are
                        excluded; no platform data is being pulled
                        automatically.
                      </span>
                    </div>
                  </div>
                  <section className="panel monthly-downloads analytics-monthly-downloads">
                    <div className="sectionhead">
                      <div>
                        <h2>Monthly reporting</h2>
                        <p>Download a monthly Excel report.</p>
                      </div>
                      <select
                        aria-label="Monthly report year"
                        value={reportYear}
                        onChange={(event) =>
                          setReportYear(Number(event.target.value))
                        }
                      >
                        {Array.from(
                          {
                            length: Math.max(
                              1,
                              new Date().getFullYear() - 2026 + 1,
                            ),
                          },
                          (_, index) => 2026 + index,
                        ).map((year) => (
                          <option key={year}>{year}</option>
                        ))}
                      </select>
                    </div>
                    <div className="tablewrap">
                      <table>
                        <thead>
                          <tr>
                            <th>MONTH</th>
                            <th>POSTS</th>
                            <th>FILE</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportMonths.map((monthName, index) => {
                            const month = index + 1;
                            const monthKey = `${reportYear}-${String(month).padStart(2, "0")}`;
                            const count = posts.filter((post) =>
                              post.date.startsWith(monthKey),
                            ).length;
                            return (
                              <tr key={monthName}>
                                <td>{monthName}</td>
                                <td>{count}</td>
                                <td>
                                  <button
                                    className="secondary"
                                    disabled={downloadingMonth === month}
                                    onClick={() =>
                                      void downloadMonthlyReport(month)
                                    }
                                  >
                                    {downloadingMonth === month ? "…" : "Excel"}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                  <div className="statusgrid">
                    {(["views", "likes", "comments", "shares"] as const).map(
                      (k) => (
                        <div className="stat" key={k}>
                          <span>Total {k}</span>
                          <strong>
                            {published.some((p) => p[k] !== null)
                              ? fmt(sum(k))
                              : "—"}
                          </strong>
                          <small>
                            {published.filter((p) => p[k] !== null).length}{" "}
                            posts with recorded data
                          </small>
                        </div>
                      ),
                    )}
                  </div>
                  <div className="twocol">
                    <section className="panel">
                      <div className="sectionhead">
                        <h2>Views by platform</h2>
                        <span className="pill">Selected week</span>
                      </div>
                      <div className="barplot">
                        {["Facebook", "TikTok", "Instagram"].map((c) => {
                          const rows = published.filter(
                            (p) => p.platform === c && p.views !== null,
                          );
                          const n = rows.reduce(
                            (s, p) => s + (p.views ?? 0),
                            0,
                          );
                          return (
                            <div key={c}>
                              <div className="memberrow">
                                <span className="inline">
                                  <Platform name={c} />
                                  {c}
                                </span>
                                <strong>
                                  {rows.length ? fmt(n) : "No data"}
                                </strong>
                              </div>
                              <div className="bigbar">
                                <span
                                  style={{
                                    width:
                                      (sum("views")
                                        ? (n / sum("views")) * 100
                                        : 0) + "%",
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                    <section className="panel">
                      <div className="sectionhead">
                        <h2>Engagement rate</h2>
                      </div>
                      <div className="engagement">
                        <strong>
                          {(() => {
                            const complete = published.filter((p) =>
                              [p.views, p.likes, p.comments, p.shares].every(
                                (v) => v !== null,
                              ),
                            );
                            const views = complete.reduce(
                              (s, p) => s + p.views!,
                              0,
                            );
                            return views
                              ? (
                                  (complete.reduce(
                                    (s, p) =>
                                      s + p.likes! + p.comments! + p.shares!,
                                    0,
                                  ) /
                                    views) *
                                  100
                                ).toFixed(1) + "%"
                              : "—";
                          })()}
                        </strong>
                        <p>
                          (Likes + comments + shares) ÷ views.
                          <br />
                          Only posts with all four metrics are included.
                        </p>
                      </div>
                    </section>
                  </div>
                  <section className="panel">
                    <div className="sectionhead">
                      <h2>Published content</h2>
                      <p>Select a post to update its metrics</p>
                    </div>
                    {table(published)}
                  </section>
                </>
              )}
              {view === "Team KPI" && (
                <>
                  <div className="team-management">
                    {isAdmin && (
                      <button className="primary" onClick={addStaff}>
                        <Plus size={18} /> Add staff
                      </button>
                    )}
                  </div>
                  {staff.length ? (
                    <div className="teamcards">
                      {staff.map((name) => {
                        const k = memberKpi(name);
                        const production = productionKpi(
                          posts,
                          name,
                          week,
                          endstr,
                        );
                        const rate = Math.round(k.weekly);
                        return (
                          <section className="panel kpicard" key={name}>
                            <Avatar name={name} />
                            <h2>{name}</h2>
                            <p>Digital Marketing</p>
                            <div
                              className="ring"
                              style={{
                                background:
                                  "conic-gradient(#e3662b " +
                                  rate +
                                  "%, #f0f0f2 0)",
                              }}
                            >
                              <span>
                                {rate}
                                <small>% weekly KPI</small>
                              </span>
                            </div>
                            <div className="kpirow">
                              <span>Selected week</span>
                              <strong>{range}</strong>
                            </div>
                            <div className="kpirow">
                              <span>Requirements met</span>
                              <strong>
                                {k.done} / {k.requirements}
                              </strong>
                            </div>
                            <div className="kpirow">
                              <span>Published posts</span>
                              <strong>{k.published}</strong>
                            </div>
                            <div className="kpirow">
                              <span>Assigned posts</span>
                              <strong>{k.assigned}</strong>
                            </div>
                            <div className="kpirow">
                              <span>Approved production</span>
                              <strong>{production.approved}</strong>
                            </div>
                            <div className="kpirow">
                              <span>Production points</span>
                              <strong>
                                {production.points} / {production.target}
                              </strong>
                            </div>
                            <div className="kpirow">
                              <span>Actual work days</span>
                              <strong>
                                {production.workingDays} × {DAILY_POINT_TARGET}
                              </strong>
                            </div>
                            <div className="kpirow">
                              <span>Average quality</span>
                              <strong>
                                {production.quality === null
                                  ? "—"
                                  : production.quality.toFixed(1) + " / 5"}
                              </strong>
                            </div>
                            <div className="kpirow">
                              <span>In progress / review</span>
                              <strong>
                                {
                                  inWeek.filter(
                                    (p) =>
                                      p.owners.includes(name) &&
                                      ["In progress", "For review"].includes(
                                        p.status,
                                      ),
                                  ).length
                                }
                              </strong>
                            </div>
                            <div className="kpi-actions">
                              <button
                                className="secondary"
                                onClick={() => {
                                  setPerson(name);
                                  setPlatform("All platforms");
                                  setQuery("");
                                  setView("Calendar");
                                }}
                              >
                                View assignments <ArrowRight size={16} />
                              </button>
                              {isAdmin && (
                                <button
                                  className="secondary danger"
                                  onClick={() => removeStaff(name)}
                                >
                                  Remove staff
                                </button>
                              )}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="empty panel">
                      No active staff. Add a staff member to start tracking KPI.
                    </div>
                  )}
                  <div className="plannotes">
                    <strong>How team KPI is calculated</strong>
                    <p>
                      Every active staff member needs three separate published
                      posts every day: one Facebook post, one TikTok post, and
                      one Static post. Weekly KPI = completed daily requirements
                      ÷ 21 × 100%. Production points are reported separately:
                      only approved original work with a final approval
                      timestamp counts; reposts and resizes are excluded.
                    </p>
                  </div>
                </>
              )}
            </>
          )}
          <footer>
            <span>
              PC HUB <b>MARKETING</b>
            </span>
            <span>Shared workspace · {posts.length} content records</span>
          </footer>
        </main>
      </div>
      <PixieAssistant isAdmin={isAdmin} />
      <dialog
        className="entry-dialog"
        ref={dialog}
        onCancel={(e) => {
          if (saving) e.preventDefault();
          else setEdit(null);
        }}
      >
        <form onSubmit={save}>
          {edit && (
            <>
              <div className="sectionhead">
                <div>
                  <h2>
                    {posts.some((p) => p.id === edit.id)
                      ? "Edit post"
                      : "Add post"}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setEdit(null)}
                  disabled={saving}
                >
                  <X size={20} />
                </button>
              </div>
              <div className="formbody">
                <div className="entry-meta">
                  <span>{edit.owners.join(", ")}</span>
                  <time>
                    {edit.publishedAt
                      ? "Posted " + manilaTimestamp(edit.publishedAt)
                      : edit.createdAt
                        ? "Added " + manilaTimestamp(edit.createdAt)
                        : "New entry"}
                  </time>
                </div>
                <fieldset
                  className="entry-fields"
                  disabled={saving || readOnly}
                >
                  <label>
                    Content title
                    <input
                      autoFocus
                      required
                      maxLength={200}
                      value={edit.title}
                      onChange={(e) =>
                        setEdit({ ...edit, title: e.target.value })
                      }
                    />
                  </label>
                  <div className="formgrid">
                    <label>
                      Platform
                      <select
                        value={edit.platform}
                        onChange={(e) =>
                          setEdit({ ...edit, platform: e.target.value })
                        }
                      >
                        {["Facebook", "TikTok", "Instagram"].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Content type
                      <select
                        value={edit.contentType}
                        onChange={(e) =>
                          setEdit({ ...edit, contentType: e.target.value })
                        }
                      >
                        {contentTypes.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Posting date
                      <input
                        type="date"
                        required
                        value={edit.date}
                        onChange={(e) =>
                          setEdit({ ...edit, date: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Posting time
                      <input
                        type="time"
                        value={edit.postedTime}
                        onChange={(e) =>
                          setEdit({ ...edit, postedTime: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    Caption
                    <textarea
                      rows={5}
                      maxLength={10000}
                      placeholder="Write a caption… emojis welcome ✨"
                      value={edit.caption ?? ""}
                      onChange={(e) =>
                        setEdit({ ...edit, caption: e.target.value })
                      }
                    />
                  </label>
                  <fieldset className="asset-fields">
                    <legend>Posting media</legend>
                    <label>
                      Video link
                      <input
                        type="url"
                        placeholder="https://drive.google.com/file/d/…/view"
                        value={edit.assetUrl ?? ""}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            assetUrl: e.target.value,
                            assetType: "video",
                          })
                        }
                      />
                    </label>
                    <label>
                      Image 1 link
                      <input
                        type="url"
                        placeholder="https://drive.google.com/file/d/…/view"
                        value={edit.coverUrl ?? ""}
                        onChange={(e) =>
                          setEdit({ ...edit, coverUrl: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Image 2 link
                      <input
                        type="url"
                        placeholder="https://drive.google.com/file/d/…/view"
                        value={edit.imageTwoUrl ?? ""}
                        onChange={(e) =>
                          setEdit({ ...edit, imageTwoUrl: e.target.value })
                        }
                      />
                    </label>
                    <div className="asset-preview-grid">
                      <AssetLinks
                        url={edit.assetUrl}
                        kind="video"
                        label="video"
                        preview
                      />
                      <AssetLinks
                        url={edit.coverUrl}
                        kind="image"
                        label="image 1"
                        preview
                      />
                      <AssetLinks
                        url={edit.imageTwoUrl}
                        kind="image"
                        label="image 2"
                        preview
                      />
                    </div>
                    <small>
                      Click a calendar card to preview the video, images, and
                      caption. Google Drive sharing controls who can view the
                      files.
                    </small>
                  </fieldset>
                  <fieldset className="asset-fields" hidden>
                    <legend>Production tracking</legend>
                    <div className="formgrid">
                      <label>
                        Workflow
                        <select
                          value={edit.workflowStatus ?? "Assigned"}
                          onChange={(e) =>
                            setEdit({ ...edit, workflowStatus: e.target.value })
                          }
                        >
                          {workflowStatuses.map((status) => (
                            <option key={status}>{status}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Work type
                        <select
                          value={edit.workType ?? "Basic static"}
                          onChange={(e) => {
                            const workType = e.target.value;
                            setEdit({
                              ...edit,
                              workType,
                              isProduction:
                                workType === "Repost / resize"
                                  ? false
                                  : edit.isProduction !== false,
                              difficultyPoints:
                                defaultDifficultyPoints[workType],
                            });
                          }}
                        >
                          {workTypes.map((type) => (
                            <option key={type}>{type}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Difficulty points
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={edit.difficultyPoints ?? 1}
                          onChange={(e) =>
                            setEdit({
                              ...edit,
                              difficultyPoints: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        Assignment date
                        <input
                          type="date"
                          value={edit.assignmentDate ?? ""}
                          onChange={(e) =>
                            setEdit({ ...edit, assignmentDate: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Production date
                        <input
                          type="date"
                          value={edit.productionDate ?? ""}
                          onChange={(e) =>
                            setEdit({ ...edit, productionDate: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        First-draft deadline
                        <input
                          type="datetime-local"
                          value={edit.firstDraftDeadline ?? ""}
                          onChange={(e) =>
                            setEdit({
                              ...edit,
                              firstDraftDeadline: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label>
                        Final deadline
                        <input
                          type="datetime-local"
                          value={edit.finalDeadline ?? ""}
                          onChange={(e) =>
                            setEdit({ ...edit, finalDeadline: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        First draft delivered
                        <input
                          type="datetime-local"
                          value={edit.firstDraftAt ?? ""}
                          onChange={(e) =>
                            setEdit({ ...edit, firstDraftAt: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Final approved at
                        <input
                          type="datetime-local"
                          value={edit.finalApprovedAt ?? ""}
                          onChange={(e) =>
                            setEdit({
                              ...edit,
                              finalApprovedAt: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label>
                        Revision count
                        <input
                          type="number"
                          min="0"
                          value={edit.revisionCount ?? 0}
                          onChange={(e) =>
                            setEdit({
                              ...edit,
                              revisionCount: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        Quality score (1–5)
                        <input
                          type="number"
                          min="1"
                          max="5"
                          value={edit.qualityScore ?? ""}
                          onChange={(e) =>
                            setEdit({
                              ...edit,
                              qualityScore:
                                e.target.value === ""
                                  ? null
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </label>
                    </div>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={edit.isProduction !== false}
                        disabled={edit.workType === "Repost / resize"}
                        onChange={(e) =>
                          setEdit({ ...edit, isProduction: e.target.checked })
                        }
                      />
                      Original production work — reposts/resizes never count
                    </label>
                    <label>
                      Concept proposal
                      <textarea
                        rows={3}
                        maxLength={4000}
                        value={edit.conceptProposal ?? ""}
                        onChange={(e) =>
                          setEdit({ ...edit, conceptProposal: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Reason of delay
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={edit.delayReason ?? ""}
                        onChange={(e) =>
                          setEdit({ ...edit, delayReason: e.target.value })
                        }
                      />
                    </label>
                  </fieldset>
                  {view === "Production Tracking" && (
                    <fieldset className="asset-fields">
                      <legend>Admin review</legend>
                      {isAdmin ? (
                        <>
                          <div className="admin-review-actions">
                            <span>Admin action</span>
                            <div className="admin-review-action-list">
                              {[
                                ["In production", "Pending review"],
                                ["Revision", "For revision"],
                                ["Approved", "Approve → For Posting"],
                                ["Denied", "Denied"],
                              ].map(([workflowStatus, label]) => {
                                const selected =
                                  workflowStatus === "In production"
                                    ? ![
                                        "Revision",
                                        "Approved",
                                        "Denied",
                                      ].includes(edit.workflowStatus ?? "")
                                    : edit.workflowStatus === workflowStatus;
                                return (
                                  <button
                                    key={workflowStatus}
                                    type="button"
                                    className={
                                      "admin-review-action" +
                                      (selected ? " selected" : "") +
                                      (workflowStatus === "Denied"
                                        ? " denied"
                                        : "")
                                    }
                                    aria-pressed={selected}
                                    onClick={() => {
                                      const approved =
                                        workflowStatus === "Approved";
                                      setEdit({
                                        ...edit,
                                        workflowStatus,
                                        status: approved
                                          ? "For posting"
                                          : edit.status,
                                        finalApprovedAt: approved
                                          ? new Date().toISOString()
                                          : edit.finalApprovedAt,
                                      });
                                    }}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <label>
                            Admin notes
                            <textarea
                              rows={4}
                              maxLength={4000}
                              placeholder="Give the editor clear review instructions…"
                              value={edit.adminNotes ?? ""}
                              onChange={(e) =>
                                setEdit({ ...edit, adminNotes: e.target.value })
                              }
                            />
                          </label>
                        </>
                      ) : (
                        <div>
                          <strong>
                            Admin action:{" "}
                            {edit.workflowStatus === "Revision"
                              ? "For revision"
                              : (edit.workflowStatus ?? "Assigned")}
                          </strong>
                          <p>{edit.adminNotes || "No admin notes yet."}</p>
                        </div>
                      )}
                    </fieldset>
                  )}
                  {edit.status === "Published" && (
                    <label>
                      Published post link
                      <input
                        type="url"
                        placeholder="Paste the Facebook, TikTok, or Instagram link"
                        value={edit.url}
                        onChange={(e) =>
                          setEdit({ ...edit, url: e.target.value })
                        }
                      />
                    </label>
                  )}
                  {edit.url && (
                    <a
                      className="linkpreview"
                      href={edit.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <span className="inline">
                        <Platform name={edit.platform} />
                        <strong>{edit.platform} post preview</strong>
                      </span>
                      <span>
                        {edit.title || "Untitled content"} · {edit.contentType}
                      </span>
                      <ArrowUpRight size={17} />
                    </a>
                  )}
                </fieldset>
                {readOnly && <p>Published entry · view only</p>}
                {message && (
                  <div className="error" role="alert">
                    {message}
                  </div>
                )}
              </div>
              <div className="formfooter">
                <button
                  className="secondary"
                  type="button"
                  disabled={saving}
                  onClick={() => setEdit(null)}
                >
                  Cancel
                </button>
                <button className="primary" disabled={saving || readOnly}>
                  {saving ? "Saving…" : "Save post"}
                  <Check size={17} />
                </button>
              </div>
            </>
          )}
        </form>
      </dialog>
      <dialog
        className="entry-preview-dialog"
        ref={previewDialog}
        onCancel={(e) => {
          e.preventDefault();
          setPreview(null);
        }}
      >
        {preview && (
          <>
            <div className="sectionhead">
              <div>
                <h2>{preview.title}</h2>
                <p>
                  {preview.platform} · {preview.format} ·{" "}
                  {preview.owners.join(", ")}
                  {preview.postedTime
                    ? " · Scheduled " + clockTime(preview.postedTime)
                    : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreview(null)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="entry-preview-body">
              <div className="preview-media-grid">
                <section>
                  <h3>Video</h3>
                  {preview.assetUrl ? (
                    <AssetLinks
                      url={preview.assetUrl}
                      kind="video"
                      label="video"
                      preview
                    />
                  ) : (
                    <p>No video link</p>
                  )}
                </section>
                <section>
                  <h3>Image 1</h3>
                  {preview.coverUrl ? (
                    <AssetLinks
                      url={preview.coverUrl}
                      kind="image"
                      label="image 1"
                      preview
                    />
                  ) : (
                    <p>No image link</p>
                  )}
                </section>
                <section>
                  <h3>Image 2</h3>
                  {preview.imageTwoUrl ? (
                    <AssetLinks
                      url={preview.imageTwoUrl}
                      kind="image"
                      label="image 2"
                      preview
                    />
                  ) : (
                    <p>No image link</p>
                  )}
                </section>
              </div>
              <section className="caption-preview">
                <h3>Caption</h3>
                <p>{preview.caption || "No caption added."}</p>
              </section>
              {view === "Production Tracking" && (
                <section className="caption-preview">
                  <h3>Admin review</h3>
                  <p>
                    <strong>
                      {preview.workflowStatus === "Revision"
                        ? "For revision"
                        : (preview.workflowStatus ?? "Assigned")}
                    </strong>
                  </p>
                  <p>{preview.adminNotes || "No admin notes yet."}</p>
                </section>
              )}
            </div>
            <div className="formfooter preview-actions">
              {isAdmin && (
                <>
                  <button
                    className="secondary"
                    onClick={() => {
                      setPreview(null);
                      openPost(preview);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="secondary danger"
                    onClick={() => {
                      setPreview(null);
                      removePost(preview);
                    }}
                  >
                    Delete
                  </button>
                </>
              )}
              {view === "Production Tracking" &&
                !isAdmin &&
                preview.workflowStatus === "Assigned" &&
                !preview.acceptedAt &&
                preview.owners.includes(
                  accountName(userName.split("@")[0], staff),
                ) && (
                  <button
                    className="secondary"
                    disabled={!!pending}
                    onClick={() => void acceptTask(preview)}
                  >
                    {pending === preview.id ? "Accepting…" : "Accept task"}
                  </button>
                )}
              {view === "For Posting" && isAdmin && !preview.completedAt && (
                <button
                  className="secondary"
                  onClick={() => {
                    setPreview(null);
                    void markScheduled(preview);
                  }}
                >
                  Done Schedule
                </button>
              )}
              {view === "Calendar" &&
                isAdmin &&
                preview.status === "Scheduled" &&
                !preview.productQueueId && (
                  <button
                    className="secondary"
                    onClick={() => {
                      setPreview(null);
                      submitPublished(preview);
                    }}
                  >
                    Submit published link
                  </button>
                )}
              <button
                className="primary"
                onClick={() =>
                  void navigator.clipboard.writeText(preview.caption ?? "")
                }
              >
                Copy caption
              </button>
            </div>
          </>
        )}
      </dialog>
      <dialog
        className="entry-dialog completion-dialog"
        ref={completionDialog}
        onCancel={(e) => {
          if (pending) e.preventDefault();
          else setCompletion(null);
        }}
      >
        <form onSubmit={confirmDone}>
          <div className="sectionhead">
            <h2>
              {completion?.productQueueId
                ? "Submit published product"
                : "Submit published post"}
            </h2>
            <button
              type="button"
              aria-label="Close completion"
              disabled={!!pending}
              onClick={() => setCompletion(null)}
            >
              <X size={20} />
            </button>
          </div>
          <div className="formbody">
            <p>{completion?.title}</p>
            <p>
              {completion?.productQueueId
                ? `Paste the live ${completion.platform} link to mark this Product List item as Published.`
                : `Paste the live ${completion?.platform} link to move this scheduled post into Published history and Team Pulse.`}
            </p>
            <label>
              Published post link
              <input
                autoFocus
                type="url"
                required
                value={publishedLink}
                onChange={(e) => setPublishedLink(e.target.value)}
                placeholder={
                  completion?.platform === "TikTok"
                    ? "https://www.tiktok.com/…"
                    : completion?.platform === "Instagram"
                      ? "https://www.instagram.com/…"
                      : "https://www.facebook.com/…"
                }
                disabled={!!pending}
              />
            </label>
            {requiresDelay && (
              <label>
                Reason of Delay
                <textarea
                  required
                  rows={3}
                  maxLength={1000}
                  value={delayReason}
                  onChange={(e) => setDelayReason(e.target.value)}
                  placeholder="Explain why this post was completed late"
                  disabled={!!pending}
                />
              </label>
            )}
            {completionError && (
              <div className="error" role="alert">
                {completionError}
              </div>
            )}
          </div>
          <div className="formfooter">
            <button
              className="secondary"
              type="button"
              disabled={!!pending}
              onClick={() => setCompletion(null)}
            >
              Cancel
            </button>
            <button className="primary" disabled={!!pending}>
              {pending ? "Saving…" : "Mark Published"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

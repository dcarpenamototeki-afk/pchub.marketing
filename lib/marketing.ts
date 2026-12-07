import { validateAssetLink } from "./assets";
export type Post = {
  selfService?: boolean;
  caption?: string;
  createdBy?: string | null;
  createdAt?: string | null;
  publishedAt?: string | null;
  assetUrl?: string;
  assetType?: string;
  coverUrl?: string;
  imageTwoUrl?: string;
  delayReason?: string;
  completedAt?: string | null;
  assignmentDate?: string;
  acceptedAt?: string | null;
  productionDate?: string;
  firstDraftDeadline?: string;
  finalDeadline?: string;
  firstDraftAt?: string;
  finalApprovedAt?: string;
  conceptProposal?: string;
  workflowStatus?: string;
  workType?: string;
  difficultyPoints?: number;
  isProduction?: boolean;
  revisionCount?: number;
  qualityScore?: number | null;
  adminNotes?: string;
  productQueueId?: string | null;
  id: string;
  title: string;
  contentType: string;
  platform: string;
  format: string;
  owners: string[];
  date: string;
  postedTime: string;
  status: string;
  url: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
};
export const staff = ["Ella", "Reg", "Elijah"];
export const statuses = [
  "Planned",
  "In progress",
  "For review",
  "For posting",
  "Scheduled",
  "Published",
];
export const contentTypes = [
  "Informative",
  "Showcase",
  "Shared post",
  "Dealer post",
  "Dealership post",
  "Entertainment",
  "Product showcase",
  "Educational",
  "Community",
  "Promotion",
  "Other",
];
export const workflowStatuses = [
  "Concept",
  "Assigned",
  "In production",
  "First draft",
  "Revision",
  "Approved",
  "Published",
  "Denied",
];
export const workTypes = [
  "Basic static",
  "Premium static",
  "Infographic",
  "Campaign artwork",
  "AI video",
  "Shoot + reel",
  "Advanced video",
  "Repost / resize",
];
export const defaultDifficultyPoints: Record<string, number> = {
  "Basic static": 1,
  "Premium static": 2,
  Infographic: 2,
  "Campaign artwork": 3,
  "AI video": 3,
  "Shoot + reel": 4,
  "Advanced video": 6,
  "Repost / resize": 0,
};
export const DAILY_POINT_TARGET = 6;
const validOptionalDate = (value: unknown, label: string) => {
  if (value === undefined || value === null || value === "") return "";
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(value))
  )
    throw Error(label + " must be a valid date.");
  return value;
};
const validOptionalTime = (value: unknown, label: string) => {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value)))
    throw Error(label + " must be a valid date and time.");
  return value;
};
const nonNegative = (value: unknown, label: string, fallback = 0) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (!Number.isSafeInteger(value) || Number(value) < 0)
    throw Error(label + " must be a non-negative whole number.");
  return Number(value);
};
export function isApprovedProduction(p: Post) {
  return (
    p.isProduction !== false &&
    (p.difficultyPoints ??
      defaultDifficultyPoints[p.workType ?? "Basic static"]) > 0 &&
    ["Approved", "Published"].includes(p.workflowStatus ?? "") &&
    Boolean(p.finalApprovedAt)
  );
}
export function seedPosts(): Post[] {
  const main = [
    ["POV / Entertainment", "Ella", "Trivia", "Reg"],
    ["POV / Meme", "Reg", "Trivia", "Ella"],
    ["Trivia", "Reg", "POV / Meme", "Elijah"],
    ["Trivia", "Elijah", "POV / Meme", "Reg"],
    ["Trivia", "Ella", "POV / Entertainment", "Elijah"],
    ["Trivia", "Elijah", "POV / Entertainment", "Ella"],
    ["Product entertainment", "Team"],
  ];
  const reels = [
    ["Product showcase", "Team", "Trivia", "Reg"],
    ["Product showcase", "Team", "Trivia", "Ella"],
    ["Trivia", "Reg", "Product showcase", "Team"],
    ["Trivia", "Elijah", "Product showcase", "Team"],
    ["Trivia", "Ella", "Product showcase", "Team"],
    ["Product showcase", "Team", "Trivia", "Elijah"],
    ["Product showcase", "Team", "Trivia", "Team"],
  ];
  const statics = [
    ["Static content", "Ella,Reg"],
    ["Static content", "Team"],
    ["Static content", "Reg,Elijah"],
    ["Static content", "Team"],
    ["Static content", "Elijah,Ella"],
    ["Static content", "Team"],
    ["Product showcase", "Team"],
    ["Static content", "Team"],
  ];
  const out: Post[] = [];
  const add = (
    title: string,
    owner: string,
    day: number,
    platform: string,
    format: string,
  ) =>
    out.push({
      id: "plan-" + out.length,
      title,
      contentType: title.toLowerCase().includes("product")
        ? "Product showcase"
        : title.toLowerCase().includes("trivia")
          ? "Educational"
          : "Entertainment",
      platform,
      format,
      owners: owner === "Team" ? [...staff] : owner.split(","),
      date: "2026-09-" + (21 + day),
      postedTime: "",
      status: "Planned",
      url: "",
      views: null,
      likes: null,
      comments: null,
      shares: null,
    });
  main.forEach((a, d) => {
    for (let i = 0; i < a.length; i += 2)
      add(a[i], a[i + 1], d, "TikTok", "Main output");
  });
  reels.forEach((a, d) => {
    for (let i = 0; i < a.length; i += 2)
      add(a[i], a[i + 1], d, "Facebook", "Reel");
  });
  statics.forEach((a, d) =>
    add(a[0], a[1], Math.min(d, 6), "Facebook", "Static"),
  );
  return out;
}
export function validatePost(raw: unknown): Post {
  if (!raw || typeof raw !== "object") throw Error("Invalid post");
  const p = raw as Post;
  if (
    typeof p.id !== "string" ||
    !p.id ||
    p.id.length > 100 ||
    typeof p.title !== "string" ||
    !p.title.trim() ||
    p.title.length > 200
  )
    throw Error("Enter a title (up to 200 characters).");
  if (
    !["Facebook", "TikTok", "Instagram"].includes(p.platform) ||
    !["Main output", "Reel", "Static"].includes(p.format) ||
    !statuses.includes(p.status) ||
    !contentTypes.includes(p.contentType)
  )
    throw Error("Choose a valid platform, content type, format and status.");
  if (
    !Array.isArray(p.owners) ||
    !p.owners.length ||
    p.owners.some((x) => typeof x !== "string" || !x.trim())
  )
    throw Error("Assign at least one team member.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(p.date) ||
    Number.isNaN(Date.parse(p.date)) ||
    new Date(p.date).toISOString().slice(0, 10) !== p.date
  )
    throw Error("Choose a valid date.");
  if (
    typeof p.postedTime !== "string" ||
    (p.postedTime && !/^\d{2}:\d{2}$/.test(p.postedTime))
  )
    throw Error("Choose a valid posting time.");
  if (typeof p.url !== "string" || p.url.length > 2048)
    throw Error("Invalid post link.");
  if (p.url) {
    const u = new URL(p.url);
    const hosts =
      p.platform === "Facebook"
        ? ["facebook.com", "www.facebook.com", "m.facebook.com", "fb.watch"]
        : p.platform === "TikTok"
          ? ["tiktok.com", "www.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]
          : ["instagram.com", "www.instagram.com"];
    if (u.protocol !== "https:" || !hosts.includes(u.hostname))
      throw Error("Use an HTTPS link from the selected platform.");
  }
  if (p.status === "Published" && !p.url)
    throw Error("Add the published post link first.");
  for (const key of ["views", "likes", "comments", "shares"] as const)
    if (
      p[key] !== null &&
      (!Number.isSafeInteger(p[key]) || (p[key] as number) < 0)
    )
      throw Error("Metrics must be non-negative whole numbers.");
  if (
    p.caption !== undefined &&
    (typeof p.caption !== "string" || p.caption.length > 10000)
  )
    throw Error("Caption must be at most 10,000 characters.");
  const assetUrl = p.assetUrl ?? "",
    coverUrl = p.coverUrl ?? "",
    imageTwoUrl = p.imageTwoUrl ?? "",
    delayReason = p.delayReason ?? "",
    assetType = p.assetType ?? "video",
    completedAt = p.completedAt ?? null;
  validateAssetLink(assetUrl);
  validateAssetLink(coverUrl);
  validateAssetLink(imageTwoUrl);
  if (!["image", "video"].includes(assetType))
    throw Error("Choose image or video.");
  if (
    completedAt !== null &&
    (typeof completedAt !== "string" ||
      !Number.isFinite(Date.parse(completedAt)))
  )
    throw Error("Invalid completion date.");
  if (typeof delayReason !== "string" || delayReason.length > 1000)
    throw Error("Reason of Delay must be at most 1,000 characters.");
  const workType = p.workType ?? "Basic static";
  if (!workTypes.includes(workType)) throw Error("Choose a valid work type.");
  const isProduction =
    workType === "Repost / resize" ? false : p.isProduction !== false;
  const difficultyPoints = nonNegative(
    p.difficultyPoints,
    "Difficulty points",
    defaultDifficultyPoints[workType],
  );
  if (difficultyPoints > 20) throw Error("Difficulty points cannot exceed 20.");
  const workflowStatus = p.workflowStatus ?? "Assigned";
  if (!workflowStatuses.includes(workflowStatus))
    throw Error("Choose a valid workflow status.");
  const finalApprovedAt = validOptionalTime(
    p.finalApprovedAt,
    "Final approval time",
  );
  if (
    isProduction &&
    ["Approved", "Published"].includes(workflowStatus) &&
    !finalApprovedAt
  )
    throw Error(
      "Record the final approval time before marking production as approved.",
    );
  const qualityScore =
    p.qualityScore === null || p.qualityScore === undefined
      ? null
      : nonNegative(p.qualityScore, "Quality score");
  if (qualityScore !== null && (qualityScore < 1 || qualityScore > 5))
    throw Error("Quality score must be from 1 to 5.");
  const adminNotes = p.adminNotes ?? "";
  if (typeof adminNotes !== "string" || adminNotes.length > 4000)
    throw Error("Admin notes must be at most 4,000 characters.");
  return {
    ...p,
    title: p.title.trim(),
    owners: [...new Set(p.owners)],
    assetUrl,
    assetType,
    coverUrl,
    imageTwoUrl,
    delayReason: delayReason.trim(),
    completedAt,
    assignmentDate: validOptionalDate(p.assignmentDate, "Assignment date"),
    acceptedAt: p.acceptedAt ?? null,
    productionDate: validOptionalDate(p.productionDate, "Production date"),
    firstDraftDeadline: validOptionalTime(
      p.firstDraftDeadline,
      "First-draft deadline",
    ),
    finalDeadline: validOptionalTime(p.finalDeadline, "Final deadline"),
    firstDraftAt: validOptionalTime(p.firstDraftAt, "First-draft time"),
    finalApprovedAt,
    conceptProposal:
      typeof p.conceptProposal === "string" ? p.conceptProposal.trim() : "",
    workflowStatus,
    workType,
    difficultyPoints,
    isProduction,
    revisionCount: nonNegative(p.revisionCount, "Revision count"),
    qualityScore,
    adminNotes: adminNotes.trim(),
    productQueueId: p.productQueueId ?? null,
  };
}

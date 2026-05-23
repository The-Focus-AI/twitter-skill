import type { Tweet, TwitterUser } from "./types.js";

const DEFAULT_BASE_URL = "https://xquik.com";

export interface BackendOptions {
  backend: "twitter" | "xquik";
  account?: string | undefined;
  args: string[];
}

export function resolveBackend(value: string | undefined): "twitter" | "xquik" {
  const normalized = (value || "twitter").trim().toLowerCase();
  if (["hermes", "hermes-tweet", "xquik"].includes(normalized)) {
    return "xquik";
  }
  return "twitter";
}

export function parseBackendOptions(args: string[]): BackendOptions {
  const output: string[] = [];
  let backend = resolveBackend(process.env.TWITTER_SKILL_BACKEND || process.env.TWITTER_BACKEND);
  let account = process.env.XQUIK_ACCOUNT || process.env.TWITTER_ACCOUNT;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--backend" && args[index + 1]) {
      backend = resolveBackend(args[index + 1]);
      index += 1;
      continue;
    }
    if (arg === "--account" && args[index + 1]) {
      account = args[index + 1];
      index += 1;
      continue;
    }
    output.push(arg);
  }

  return { backend, account, args: output };
}

export function extractTweetId(input: string | undefined): string {
  const value = (input || "").trim();
  const match = value.match(/status\/(\d+)/);
  if (match?.[1]) return match[1];
  return /^\d+$/.test(value) ? value : "";
}

export function buildXquikUrl(
  path: string,
  query: Record<string, string | number | boolean | undefined> = {},
  baseUrl = process.env.XQUIK_BASE_URL || DEFAULT_BASE_URL
): URL {
  const url = new URL(path.replace(/^\//, ""), `${baseUrl.replace(/\/+$/, "")}/`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export function buildXquikHeaders(apiKey = process.env.XQUIK_API_KEY || "", hasBody = false): HeadersInit {
  const headers: Record<string, string> = {
    "User-Agent": "twitter-skill/1.3",
  };
  if (apiKey.startsWith("xq_")) {
    headers["x-api-key"] = apiKey;
  } else if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (hasBody) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

export function xquikActionsEnabled(): boolean {
  return (process.env.HERMES_TWEET_ENABLE_ACTIONS || "").toLowerCase() === "true";
}

export function requireXquikActionsEnabled(): void {
  if (!xquikActionsEnabled()) {
    throw new Error("Hermes Tweet write actions are disabled. Set HERMES_TWEET_ENABLE_ACTIONS=true to continue.");
  }
}

export async function xquikRequest<T>(
  method: string,
  path: string,
  query?: Record<string, string | number | boolean | undefined>,
  body?: unknown
): Promise<T> {
  const apiKey = process.env.XQUIK_API_KEY || "";
  if (!apiKey) {
    throw new Error("XQUIK_API_KEY is not set.");
  }

  const response = await fetch(buildXquikUrl(path, query), {
    method,
    headers: buildXquikHeaders(apiKey, body !== undefined),
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = payload as { error?: string; detail?: string; title?: string; message?: string };
    throw new Error(error.error || error.detail || error.title || error.message || `API request failed: ${response.status}`);
  }

  return payload as T;
}

function unwrapPayload(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object") return {};
  const record = value as Record<string, unknown>;
  const data = record.data;
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return record;
}

function firstValue(...values: unknown[]): unknown {
  return values.find((value) => value !== undefined && value !== null && value !== "");
}

function asCount(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function pickArray(payload: unknown, keys: string[]): unknown[] {
  if (Array.isArray(payload)) return payload;
  const unwrapped = unwrapPayload(payload);
  if (Array.isArray(unwrapped)) return unwrapped;
  for (const key of keys) {
    const value = unwrapped[key] ?? asRecord(payload)[key];
    if (Array.isArray(value)) return value;
  }
  for (const value of Object.values(unwrapped)) {
    if (Array.isArray(value)) return value;
  }
  return [];
}

export function normalizeXquikTweet(input: unknown): Tweet {
  const root = unwrapPayload(input);
  const tweet = unwrapPayload(root.tweet || root.post || root);
  const author = asRecord(tweet.author || tweet.user);
  const metrics = asRecord(tweet.public_metrics);
  const legacy = asRecord(author.legacy);

  return {
    id: String(firstValue(tweet.id, tweet.tweetId, tweet.tweet_id, tweet.rest_id, tweet.id_str, "")),
    text: String(firstValue(tweet.fullText, tweet.full_text, tweet.text, tweet.content, tweet.body, legacy.full_text, "")),
    author_id: firstValue(tweet.author_id, tweet.authorId, author.id, author.userId) as string | undefined,
    created_at: firstValue(tweet.createdAt, tweet.created_at, tweet.created, tweet.timestamp, legacy.created_at) as string | undefined,
    conversation_id: firstValue(tweet.conversation_id, tweet.conversationId) as string | undefined,
    public_metrics: {
      retweet_count: asCount(firstValue(tweet.retweetCount, tweet.retweets, metrics.retweet_count, legacy.retweet_count)),
      reply_count: asCount(firstValue(tweet.replyCount, tweet.replies, metrics.reply_count, legacy.reply_count)),
      like_count: asCount(firstValue(tweet.likeCount, tweet.likes, metrics.like_count, legacy.favorite_count)),
      quote_count: asCount(firstValue(tweet.quoteCount, metrics.quote_count)),
      bookmark_count: asCount(firstValue(tweet.bookmarkCount, tweet.bookmarks, metrics.bookmark_count)),
      impression_count: asCount(firstValue(tweet.impressionCount, tweet.views, metrics.impression_count)),
    },
  };
}

export function normalizeXquikTweets(payload: unknown): Tweet[] {
  return pickArray(payload, ["tweets", "results", "items", "data", "thread", "replies", "bookmarks", "timeline"])
    .map(normalizeXquikTweet)
    .filter((tweet) => tweet.id || tweet.text);
}

export function normalizeXquikUser(input: unknown): TwitterUser {
  const root = unwrapPayload(input);
  const user = unwrapPayload(root.user || root.profile || root);
  const legacy = asRecord(user.legacy);
  const metrics = asRecord(user.public_metrics);
  const username = String(firstValue(user.username, user.screen_name, user.handle, legacy.screen_name, user.id, "unknown")).replace(/^@/, "");

  return {
    id: String(firstValue(user.id, user.userId, user.rest_id, user.id_str, "")),
    name: String(firstValue(user.name, legacy.name, username)),
    username,
    description: firstValue(user.description, user.bio, legacy.description) as string | undefined,
    verified: Boolean(firstValue(user.verified, user.isVerified, legacy.verified, false)),
    public_metrics: {
      followers_count: asCount(firstValue(user.followers, user.followersCount, metrics.followers_count, legacy.followers_count)),
      following_count: asCount(firstValue(user.following, user.followingCount, metrics.following_count, legacy.friends_count)),
      tweet_count: asCount(firstValue(user.tweetCount, metrics.tweet_count, legacy.statuses_count)),
      listed_count: asCount(firstValue(user.listedCount, metrics.listed_count, legacy.listed_count)),
    },
  };
}

export function normalizeXquikUsers(payload: unknown): TwitterUser[] {
  return pickArray(payload, ["users", "results", "items", "data", "followers", "following"])
    .map(normalizeXquikUser)
    .filter((user) => user.id || user.username);
}

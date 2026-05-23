import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  buildXquikHeaders,
  buildXquikUrl,
  extractTweetId,
  normalizeXquikTweet,
  normalizeXquikTweets,
  normalizeXquikUser,
  parseBackendOptions,
  requireXquikActionsEnabled,
  xquikRequest,
} from "./xquik.js";

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = globalThis.fetch;

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  globalThis.fetch = ORIGINAL_FETCH;
});

describe("Hermes Tweet backend helpers", () => {
  it("parses backend and account options without passing them to commands", () => {
    process.env.TWITTER_SKILL_BACKEND = "twitter";
    const parsed = parseBackendOptions([
      "--backend",
      "hermes-tweet",
      "--account",
      "brand_ops",
      "search",
      "launch",
    ]);

    assert.deepEqual(parsed, {
      backend: "xquik",
      account: "brand_ops",
      args: ["search", "launch"],
    });
  });

  it("builds Xquik URLs and accepts tweet URLs as IDs", () => {
    const url = buildXquikUrl(
      "/api/v1/x/tweets/search",
      { query: "from:openai", limit: 25 },
      "https://example.test/"
    );

    assert.equal(url.toString(), "https://example.test/api/v1/x/tweets/search?query=from%3Aopenai&limit=25");
    assert.equal(extractTweetId("https://x.com/openai/status/1234567890"), "1234567890");
    assert.equal(extractTweetId("123"), "123");
    assert.equal(extractTweetId("not-a-tweet"), "");
  });

  it("builds authentication headers for Xquik API keys", () => {
    assert.deepEqual(buildXquikHeaders("xq_test", true), {
      "User-Agent": "twitter-skill/1.3",
      "x-api-key": "xq_test",
      "Content-Type": "application/json",
    });

    assert.deepEqual(buildXquikHeaders("token", false), {
      "User-Agent": "twitter-skill/1.3",
      Authorization: "Bearer token",
    });
  });

  it("normalizes common Hermes Tweet tweet and user response shapes", () => {
    const tweet = normalizeXquikTweet({
      data: {
        tweet: {
          tweetId: "42",
          fullText: "Hermes Tweet can search X.",
          author: { userId: "7", screen_name: "hermes" },
          likeCount: 5,
          replyCount: 2,
        },
      },
    });

    assert.equal(tweet.id, "42");
    assert.equal(tweet.text, "Hermes Tweet can search X.");
    assert.equal(tweet.author_id, "7");
    assert.equal(tweet.public_metrics?.like_count, 5);
    assert.equal(tweet.public_metrics?.reply_count, 2);

    const users = normalizeXquikUser({
      user: {
        rest_id: "7",
        legacy: {
          name: "Hermes",
          screen_name: "hermes",
          followers_count: 100,
        },
      },
    });

    assert.equal(users.id, "7");
    assert.equal(users.username, "hermes");
    assert.equal(users.public_metrics?.followers_count, 100);
  });

  it("normalizes tweet arrays from nested result keys", () => {
    const tweets = normalizeXquikTweets({
      results: [
        { id: "1", text: "first" },
        { tweet_id: "2", content: "second" },
      ],
    });

    assert.deepEqual(tweets.map((tweet) => tweet.id), ["1", "2"]);
  });

  it("requires explicit enablement for write actions", () => {
    process.env.HERMES_TWEET_ENABLE_ACTIONS = "false";
    assert.throws(
      () => requireXquikActionsEnabled(),
      /Hermes Tweet write actions are disabled/
    );

    process.env.HERMES_TWEET_ENABLE_ACTIONS = "true";
    assert.doesNotThrow(() => requireXquikActionsEnabled());
  });

  it("sends method, query, headers, and JSON body through xquikRequest", async () => {
    process.env.XQUIK_API_KEY = "xq_test";
    process.env.XQUIK_BASE_URL = "https://example.test";

    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;
    globalThis.fetch = async (input: URL | RequestInfo, init?: RequestInit): Promise<Response> => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const payload = await xquikRequest<{ data: { ok: boolean } }>(
      "POST",
      "/api/v1/x/tweets",
      { account: "brand_ops" },
      { text: "ship it" }
    );

    assert.deepEqual(payload, { data: { ok: true } });
    assert.equal(capturedUrl, "https://example.test/api/v1/x/tweets?account=brand_ops");
    assert.equal(capturedInit?.method, "POST");
    assert.equal(capturedInit?.body, JSON.stringify({ text: "ship it" }));
    assert.equal((capturedInit?.headers as Record<string, string>)["x-api-key"], "xq_test");
  });
});

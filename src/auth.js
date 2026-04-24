import { createClient } from "redis";

// ─── Redis client ─────────────────────────────────────────────────────────────
// Tokens are stored in Redis so they persist across redeploys.
// REDIS_URL is auto-injected by Railway when you add a Redis database.

let client;

async function getRedisClient() {
  if (!client) {
    client = createClient({ url: process.env.REDIS_URL });
    client.on("error", (err) => console.error("Redis error:", err));
    await client.connect();
  }
  return client;
}

// ─── Token storage ────────────────────────────────────────────────────────────

export async function saveTokens(tokens) {
  const redis = await getRedisClient();
  await redis.set("strava_tokens", JSON.stringify(tokens));
  console.log("💾 Tokens saved to Redis.");
}

export async function loadTokens() {
  const redis = await getRedisClient();
  const data = await redis.get("strava_tokens");
  return data ? JSON.parse(data) : null;
}

// ─── Token validation ─────────────────────────────────────────────────────────
// Returns a valid access token, refreshing automatically if expired.
// Strava tokens expire after 6 hours — this handles that transparently.

export async function getValidToken() {
  const tokens = await loadTokens();
  if (!tokens) throw new Error("No tokens found. Complete OAuth at /auth first.");

  const now = Math.floor(Date.now() / 1000);
  const bufferSeconds = 300; // refresh 5 minutes before expiry

  if (tokens.expires_at > now + bufferSeconds) {
    return tokens.access_token;
  }

  console.log("🔄 Access token expired, refreshing...");
  return refreshToken(tokens.refresh_token);
}

// ─── Token refresh ────────────────────────────────────────────────────────────

async function refreshToken(refreshToken) {
  const { STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET } = process.env;

  const res = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: STRAVA_CLIENT_ID,
      client_secret: STRAVA_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  const data = await res.json();
  if (!data.access_token) throw new Error("Token refresh failed: " + JSON.stringify(data));

  await saveTokens({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at,
  });
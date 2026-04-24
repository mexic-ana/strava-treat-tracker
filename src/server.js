import express from "express";
import { calculateTreats, formatTreatComment } from "./treats.js";
import { getValidToken, saveTokens } from "./auth.js";

const app = express();
app.use(express.json());
app.use(express.static("public"));

// ─── Environment variables ────────────────────────────────────────────────────
// Set these in your Railway (or .env) settings:
// STRAVA_CLIENT_ID     — from strava.com/settings/api
// STRAVA_CLIENT_SECRET — from strava.com/settings/api
// STRAVA_VERIFY_TOKEN  — any random string you choose
// ATHLETE_NAME         — your name, used in the treat message (default: "You")
// REDIS_URL            — auto-injected by Railway when you add a Redis database

const {
  STRAVA_CLIENT_ID,
  STRAVA_CLIENT_SECRET,
  STRAVA_VERIFY_TOKEN,
  PORT = 3000,
} = process.env;

// ─── OAuth: Step 1 – redirect to Strava ───────────────────────────────────────
// Visit /auth in your browser to connect your Strava account.
// Only needs to be done once — tokens are persisted in Redis.

app.get("/auth", (req, res) => {
  const params = new URLSearchParams({
    client_id: STRAVA_CLIENT_ID,
    redirect_uri: `${req.protocol}://${req.get("host")}/auth/callback`,
    response_type: "code",
    scope: "activity:read_all,activity:write",
  });
  res.redirect(`https://www.strava.com/oauth/authorize?${params}`);
});

// ─── OAuth: Step 2 – handle callback ──────────────────────────────────────────

app.get("/auth/callback", async (req, res) => {
  const { code, error } = req.query;
  if (error) return res.status(400).send(`Strava auth error: ${error}`);

  const response = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: STRAVA_CLIENT_ID,
      client_secret: STRAVA_CLIENT_SECRET,
      code,
      grant_type: "authorization_code",
    }),
  });

  const data = await response.json();
  if (!data.access_token) {
    return res.status(400).send("Token exchange failed: " + JSON.stringify(data));
  }

  saveTokens({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at,
    athlete_id: data.athlete?.id,
  });

  res.send(`
    <h2>✅ Connected to Strava!</h2>
    <p>Athlete: ${data.athlete?.firstname} ${data.athlete?.lastname}</p>
    <p>Treat Tracker is now active!</p>
  `);
});

// ─── Webhook: verification handshake ──────────────────────────────────────────
// Strava pings this endpoint when you register the webhook to verify ownership.

app.get("/webhook", (req, res) => {
  const { "hub.mode": mode, "hub.verify_token": token, "hub.challenge": challenge } = req.query;
  if (mode === "subscribe" && token === STRAVA_VERIFY_TOKEN) {
    console.log("✅ Webhook verified by Strava");
    return res.json({ "hub.challenge": challenge });
  }
  res.sendStatus(403);
});

// ─── Webhook: activity events ─────────────────────────────────────────────────
// Strava sends a POST here every time a new activity is created.
// We fetch the activity details, calculate treats, and append to the description.

app.post("/webhook", async (req, res) => {
  // Always respond 200 immediately so Strava doesn't retry
  res.sendStatus(200);

  const { object_type, aspect_type, object_id } = req.body;
  console.log(`📩 Webhook received: type=${object_type}, aspect=${aspect_type}, id=${object_id}`);

  // Only process new activities
  if (object_type !== "activity" || aspect_type !== "create") {
    console.log("⏭️ Skipping — not a new activity event");
    return;
  }

  try {
    const token = await getValidToken();
    console.log("🔑 Got valid token");

    // Fetch full activity details from Strava
    const activityRes = await fetch(`https://www.strava.com/api/v3/activities/${object_id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const activity = await activityRes.json();

    console.log(`📊 Activity "${activity.name}" (${activity.type})`);
    console.log(`   calories: ${activity.calories}`);
    console.log(`   kilojoules: ${activity.kilojoules}`);
    console.log(`   moving_time: ${activity.moving_time}s`);

    // Use calories directly if available, otherwise convert from kilojoules
    const calories = activity.calories
      ? activity.calories
      : activity.kilojoules
        ? Math.round(activity.kilojoules * 0.239)
        : null;

    console.log(`🔥 Resolved calories: ${calories}`);

    if (!calories || calories < 50) {
      console.log(`⏭️ Skipping — not enough calorie data (${calories})`);
      return;
    }

    const treats = calculateTreats(calories);
    if (!treats.length) {
      console.log(`⏭️ Skipping — ${calories} cal not enough for any treats yet`);
      return;
    }

    // Format and append treat text to existing description
    const comment = formatTreatComment(treats, calories, activity.name, activity.type);
    console.log(`🥐 Appending to description: ${comment}`);

    const existingDescription = activity.description || "";
    const newDescription = existingDescription
      ? `${existingDescription}\n\n${comment}`
      : comment;

    const updateRes = await fetch(`https://www.strava.com/api/v3/activities/${object_id}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ description: newDescription }),
    });

    const updateData = await updateRes.json();
    console.log(`📬 Update response: ${JSON.stringify(updateData?.name)}`);
    console.log(`✅ Done!`);
  } catch (err) {
    console.error(`❌ Error processing activity ${object_id}:`, err);
  }
});

app.listen(PORT, () => console.log(`🥐 Treat Tracker running on port ${PORT}`));
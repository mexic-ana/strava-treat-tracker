# 🥐 Strava Treat Tracker

Automatically calculates and appends treats earned to your Strava activity descriptions based on calories burned.

> "Ana earned some treats with this run!
> 🍰 1 cake slice & 🥟 4 dumplings"

Built with Node.js, deployed on Railway, and triggered automatically via Strava webhooks. Every time a new activity syncs, your description gets updated within seconds — no manual steps.

---

## How it works

1. You finish a workout
2. Your GPS watch syncs to Strava
3. Strava pings this server via webhook
4. Server fetches calories from the activity
5. Calculates treats earned (whole numbers only, no sad decimals)
6. Appends the treat list to your activity description ✅

---

## Setup

### Prerequisites
- A [Strava](https://strava.com) account
- A [Railway](https://railway.app) account
- A [GitHub](https://github.com) account

### 1. Create a Strava API app
Go to [strava.com/settings/api](https://strava.com/settings/api) and create an application. Note your **Client ID** and **Client Secret**.

### 2. Deploy to Railway
1. Fork this repo
2. In Railway: **New Project** → **Deploy from GitHub repo** → select your fork
3. Add a **Redis** database to your project
4. Add these environment variables:

| Variable | Value |
|---|---|
| `STRAVA_CLIENT_ID` | From strava.com/settings/api |
| `STRAVA_CLIENT_SECRET` | From strava.com/settings/api |
| `STRAVA_VERIFY_TOKEN` | Any random string you choose |
| `ATHLETE_NAME` | Your name (default: "You") |

5. Generate a public domain in Railway → your service → **Settings** → **Networking** → **Generate Domain**

### 3. Update Strava API settings
Go to strava.com/settings/api and set:
- **Authorization Callback Domain** → your Railway domain (no `https://`)

### 4. Authorize your Strava account
Visit `https://your-railway-url/auth` and complete the OAuth flow. Only needs to be done once — tokens are persisted in Redis.

### 5. Register the Strava webhook
Run this once from your terminal:

```bash
curl -X POST https://www.strava.com/api/v3/push_subscriptions \
  -F client_id=YOUR_CLIENT_ID \
  -F client_secret=YOUR_CLIENT_SECRET \
  -F callback_url=https://your-railway-url/webhook \
  -F verify_token=YOUR_VERIFY_TOKEN
```

You'll get back a subscription ID confirming it worked. That's it — you're live! 🎉

---

## Customizing treats

Edit `src/treats.js` to add, remove, or change treats and their per-item calorie values.

Current defaults:

| Treat | Calories |
|---|---|
| 🥐 Croissant | 270 |
| 🍵 Matcha latte | 220 |
| 🥟 Dumpling | 50 |
| 🌮 Taco | 200 |
| 🍰 Cake slice | 320 |
| 🥧 Pie slice | 320 |

The algorithm greedily assigns the highest-calorie treat that fits, then fills remaining calories with smaller treats — always whole numbers.

---

## Tech stack

- **Runtime:** Node.js 18+
- **Framework:** Express
- **Token storage:** Redis (via Railway)
- **Hosting:** Railway
- **API:** Strava v3

---

## License

MIT
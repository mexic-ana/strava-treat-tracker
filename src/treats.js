// ─── Treat menu ───────────────────────────────────────────────────────────────
// Add, remove, or edit treats and their per-item calorie values here.
// The algorithm will automatically calculate the best whole-number combination.

export const TREATS = [
  { name: "croissant",    emoji: "🥐", calories: 270 },
  { name: "matcha latte", emoji: "🍵", calories: 220 },
  { name: "dumpling",     emoji: "🥟", calories: 50  },
  { name: "taco",         emoji: "🌮", calories: 200 },
  { name: "cake slice",   emoji: "🍰", calories: 320 },
  { name: "pie slice",    emoji: "🥧", calories: 320 },
];

// ─── Activity type labels ─────────────────────────────────────────────────────
// Maps Strava activity types to friendly names used in the description.
// Add or edit entries to match your preferred wording.

const ACTIVITY_TYPES = {
  Run: "run",
  Ride: "ride",
  Swim: "swim",
  Walk: "walk",
  Hike: "hike",
  WeightTraining: "lifting sesh",
  Workout: "workout",
  Yoga: "yoga sesh",
  VirtualRide: "indoor ride",
  VirtualRun: "treadmill run",
};

// ─── Core calculation logic ───────────────────────────────────────────────────
// Greedily assigns the highest-calorie treats first, then fills remaining
// calories with smaller treats. Returns whole numbers only — no sad decimals.

export function calculateTreats(totalCalories) {
  const sorted = [...TREATS].sort((a, b) => b.calories - a.calories);
  const earned = [];
  let remaining = totalCalories;

  for (const treat of sorted) {
    const count = Math.floor(remaining / treat.calories);
    if (count > 0) {
      earned.push({ ...treat, count });
      remaining -= count * treat.calories;
    }
  }

  return earned;
}

// ─── Comment formatter ────────────────────────────────────────────────────────
// Formats the treat list into the text appended to the Strava description.
// Set ATHLETE_NAME in your environment variables to personalize the message.
// Defaults to "You" if not set.

export function formatTreatComment(treats, calories, activityName, activityType) {
  const name = process.env.ATHLETE_NAME || "You";
  const type = ACTIVITY_TYPES[activityType] || "activity";

  const treatLines = treats
    .map(t => {
      const plural = t.count === 1 ? t.name : `${t.name}s`;
      return `${t.emoji} ${t.count} ${plural}`;
    })
    .join(" & ");

  return `${name} earned some treats with this ${type}!\n${treatLines}`;
}
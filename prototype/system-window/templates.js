/* Quest templates: plain data. A content pack is just a list like this one.
 * New habits, workouts and skills are added by writing data, never code.
 * Fields: name, kind, measurement {type, target, unit, items}, schedule, statMap,
 * effortMinutes, difficulty, gate.
 */
const TEMPLATES = [
  { key: "dsa", label: "DSA problems", name: "Solve DSA problems", kind: "habit", gate: "Craft",
    measurement: { type: "count", target: 2, unit: "x", step: 1 }, statMap: { INT: 0.9, AGI: 0.1 }, effortMinutes: 45, difficulty: "hard" },
  { key: "meds", label: "Meds", name: "B12 + Vitamin D", kind: "habit", gate: "Vitality",
    measurement: { type: "boolean" }, statMap: { VIT: 1 }, effortMinutes: 2, difficulty: "easy" },
  { key: "pushday", label: "Workout: Push day", name: "Push day", kind: "routine", gate: "Body",
    measurement: { type: "checklist", items: [
      { name: "Push-ups", target: 45, step: 15 }, { name: "Pike push-ups", target: 30, step: 10 },
      { name: "Dips", target: 30, step: 10 }, { name: "Plank (sec)", target: 120, step: 30 } ] },
    statMap: { STR: 0.8, VIT: 0.2 }, effortMinutes: 40, difficulty: "hard", schedule: { type: "weekdays", days: [1, 3, 5] } },
  { key: "physio", label: "Physio routine", name: "Physio routine", kind: "routine", gate: "Body",
    measurement: { type: "checklist", items: [
      { name: "Glute bridges", target: 20, step: 10 }, { name: "Dead bugs", target: 20, step: 10 },
      { name: "Chin tucks", target: 15, step: 5 }, { name: "Wall angels", target: 15, step: 5 } ] },
    statMap: { STR: 0.6, VIT: 0.4 }, effortMinutes: 15 },
  { key: "run", label: "Running", name: "Run", kind: "habit", gate: "Body",
    measurement: { type: "duration", target: 30, unit: "min", step: 10 }, statMap: { VIT: 0.6, AGI: 0.4 }, effortMinutes: 30 },
  { key: "focus", label: "Rift (focus)", name: "Rift · focus minutes", kind: "habit", gate: "Craft",
    measurement: { type: "duration", target: 45, unit: "min", step: 15 }, statMap: { AGI: 0.7, INT: 0.3 }, effortMinutes: 45 },
  { key: "sleep", label: "Sleep by 00:30", name: "In bed by 00:30", kind: "habit", gate: "Vitality",
    measurement: { type: "boolean" }, statMap: { VIT: 1 }, effortMinutes: 5 },
  { key: "reels", label: "Reels limit", name: "Reels under budget", kind: "limit", gate: "Self",
    measurement: { type: "atMost", target: 30, unit: "min", step: 10 }, statMap: { SEN: 0.6, AGI: 0.4 }, effortMinutes: 10 },
  { key: "read", label: "Reading", name: "Read pages", kind: "habit", gate: "Craft",
    measurement: { type: "count", target: 10, unit: "pages", step: 5 }, statMap: { INT: 0.7, SEN: 0.3 }, effortMinutes: 20 },
  { key: "lang", label: "Learn a language", name: "Japanese practice", kind: "skill", gate: "Craft",
    measurement: { type: "duration", target: 15, unit: "min", step: 5 }, statMap: { INT: 0.7, SEN: 0.3 }, effortMinutes: 15 },
  { key: "reach", label: "Reach out", name: "Message one person", kind: "habit", gate: "Bonds",
    measurement: { type: "boolean" }, statMap: { SEN: 1 }, effortMinutes: 5, schedule: { type: "weekdays", days: [0] } },
];

/* Quick test quests: each takes a few taps, so the whole Daily Quest loop (log → clear → +15 Mana →
   Penalty Zone lifts) can be tried in a minute on the phone. Replaced by your real quests later. */
TEMPLATES.push(
  { key: "t-water", label: "Test: water", name: "Drink water", kind: "habit", gate: "Vitality",
    measurement: { type: "count", target: 3, unit: "glasses", step: 1 }, statMap: { VIT: 1 }, effortMinutes: 2, difficulty: "easy" },
  { key: "t-push", label: "Test: push-ups", name: "Push-ups", kind: "habit", gate: "Body",
    measurement: { type: "count", target: 20, unit: "reps", step: 10 }, statMap: { STR: 1 }, effortMinutes: 5 },
  { key: "t-read", label: "Test: read", name: "Read", kind: "habit", gate: "Craft",
    measurement: { type: "duration", target: 10, unit: "min", step: 5 }, statMap: { INT: 0.8, SEN: 0.2 }, effortMinutes: 10 },
  { key: "t-bed", label: "Test: make bed", name: "Make your bed", kind: "habit", gate: "Self",
    measurement: { type: "boolean" }, statMap: { SEN: 0.5, VIT: 0.5 }, effortMinutes: 2, difficulty: "easy" },
);

/* What a new user gets on day one (the "Preparation of the Bearer" starter quest). */
const STARTER = ["t-water", "t-push", "t-read", "t-bed"];
/* Bumped when STARTER changes: older installs swap the previous starter quests for the new set. */
const STARTER_VERSION = 2;
const OLD_STARTER = ["dsa", "meds", "physio", "focus"];

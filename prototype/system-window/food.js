/* Fuel: food logging, nutrition targets, and the link into the quest engine.
 *
 * Numbers come from a food table, never from the AI. The AI (ai.js) only turns
 * free text or a photo into a list of foods and portions; when a food is in the
 * table, the table's values win. Values below are approximate per typical serving
 * (IFCT 2017 / common Indian portions) and are editable per user.
 */
const Food = (() => {
  /* Added (free) sugar in grams per serving, and whether a food counts as junk (deep-fried, ultra-processed or a sweet).
     Natural sugar in fruit and plain milk is not counted. Foods not listed have 0 g and are not junk. */
  const EXTRA = {
    tea: [8], coffee: [8], lassi: [25], pb: [2], bread: [1.5], brownbread: [1.5], whey: [1],
    pizza: [4, 1], burger: [6, 1], samosa: [1, 1], maggi: [2, 1],
    gulabjamun: [18, 1], jalebi: [22, 1], rasgulla: [20, 1], ladoo: [14, 1], kheer: [25], halwa: [30, 1], icecream: [14, 1],
    chocolate: [22, 1], cake: [25, 1], donut: [12, 1], chikki: [12, 1], sugar: [4],
    cola: [35, 1], juice: [25, 1], energydrink: [27, 1], milkshake: [35, 1],
    chips: [0.5, 1], biscuits: [10, 1], pakora: [1, 1], vadapav: [3, 1], panipuri: [6, 1], fries: [0, 1], noodles: [3, 1],
  };
  // id, name, aliases, serving label, grams per serving, per-serving kcal / protein / carbs / fat
  const DB = [
    ["roti", "Roti / chapati", ["roti", "chapati", "chapatti", "phulka", "fulka"], "piece", 40, 110, 3.5, 18, 3],
    ["paratha", "Paratha (plain)", ["paratha", "parotta"], "piece", 80, 260, 5, 36, 10],
    ["rice", "Rice, cooked", ["rice", "chawal", "steamed rice", "white rice"], "cup", 160, 205, 4.2, 45, 0.4],
    ["dal", "Dal (toor / moong)", ["dal", "daal", "toor dal", "moong dal", "lentils"], "cup", 200, 180, 10, 26, 4],
    ["rajma", "Rajma", ["rajma", "kidney beans"], "cup", 200, 230, 13, 37, 4],
    ["chole", "Chole / chana masala", ["chole", "chana", "chickpeas", "chana masala"], "cup", 200, 270, 13, 40, 7],
    ["egg", "Egg, whole", ["egg", "eggs", "boiled egg", "boiled eggs"], "piece", 50, 75, 6.3, 0.6, 5],
    ["eggwhite", "Egg white", ["egg white", "egg whites"], "piece", 33, 17, 3.6, 0.2, 0],
    ["omelette", "Omelette (2 eggs)", ["omelette", "omelet", "omlet"], "piece", 120, 190, 13, 2, 15],
    ["milk", "Milk, toned", ["milk", "glass of milk"], "glass", 250, 145, 8, 12, 7.5],
    ["curd", "Curd / dahi", ["curd", "dahi", "yogurt", "yoghurt"], "cup", 200, 120, 7, 9, 6],
    ["paneer", "Paneer", ["paneer", "cottage cheese"], "100 g", 100, 265, 18, 3.5, 20],
    ["chicken", "Chicken breast, cooked", ["chicken breast", "grilled chicken", "chicken"], "100 g", 100, 165, 31, 0, 3.6],
    ["chickencurry", "Chicken curry", ["chicken curry", "butter chicken", "chicken gravy"], "cup", 220, 280, 25, 8, 16],
    ["fish", "Fish, cooked", ["fish", "fish fry", "fish curry"], "100 g", 100, 150, 22, 0, 6],
    ["mutton", "Mutton curry", ["mutton", "mutton curry", "goat curry"], "cup", 220, 350, 25, 6, 25],
    ["soya", "Soya chunks (dry weight)", ["soya", "soya chunks", "soy chunks", "meal maker"], "50 g", 50, 172, 26, 16, 0.3],
    ["tofu", "Tofu", ["tofu"], "100 g", 100, 145, 15, 3, 8],
    ["peanuts", "Peanuts", ["peanuts", "groundnuts", "moongphali"], "30 g", 30, 170, 7.5, 5, 14],
    ["almonds", "Almonds (10)", ["almonds", "badam"], "10 pcs", 12, 70, 2.5, 2.5, 6],
    ["pb", "Peanut butter", ["peanut butter"], "tbsp", 16, 95, 4, 3, 8],
    ["whey", "Whey protein", ["whey", "protein shake", "protein powder", "scoop of whey"], "scoop", 30, 120, 24, 3, 1.5],
    ["banana", "Banana", ["banana", "bananas", "kela"], "piece", 118, 105, 1.3, 27, 0.4],
    ["apple", "Apple", ["apple", "apples"], "piece", 180, 95, 0.5, 25, 0.3],
    ["oats", "Oats", ["oats", "oatmeal", "porridge"], "40 g", 40, 150, 5, 27, 2.5],
    ["bread", "Bread slice", ["bread", "white bread", "toast"], "slice", 28, 70, 2.5, 13, 1],
    ["brownbread", "Brown bread slice", ["brown bread", "whole wheat bread"], "slice", 28, 75, 3.5, 13, 1],
    ["idli", "Idli", ["idli", "idly", "idlis"], "piece", 40, 40, 2, 8, 0.2],
    ["dosa", "Dosa, plain", ["dosa", "plain dosa"], "piece", 90, 170, 4, 28, 5],
    ["masaladosa", "Masala dosa", ["masala dosa"], "piece", 180, 350, 7, 50, 14],
    ["sambar", "Sambar", ["sambar", "sambhar"], "cup", 200, 130, 6, 18, 4],
    ["rasam", "Rasam", ["rasam"], "cup", 200, 60, 2, 10, 1],
    ["upma", "Upma", ["upma"], "cup", 200, 250, 6, 35, 9],
    ["poha", "Poha", ["poha", "aval"], "cup", 160, 250, 5, 40, 8],
    ["khichdi", "Khichdi", ["khichdi", "kichdi"], "cup", 200, 230, 8, 38, 5],
    ["curdrice", "Curd rice", ["curd rice", "thayir sadam"], "cup", 220, 220, 6, 35, 6],
    ["vegbiryani", "Veg biryani", ["veg biryani", "vegetable biryani", "pulao"], "plate", 300, 450, 10, 70, 14],
    ["chickenbiryani", "Chicken biryani", ["chicken biryani", "biryani"], "plate", 350, 600, 28, 70, 22],
    ["sabzi", "Mixed veg sabzi", ["sabzi", "sabji", "mixed veg", "vegetable curry", "curry"], "cup", 150, 150, 4, 15, 9],
    ["aloo", "Aloo sabzi", ["aloo", "aloo sabzi", "potato curry"], "cup", 150, 200, 3, 25, 10],
    ["palakpaneer", "Palak paneer", ["palak paneer"], "cup", 200, 280, 14, 10, 20],
    ["salad", "Salad", ["salad", "cucumber", "kachumber"], "bowl", 150, 50, 2, 10, 0.3],
    ["sprouts", "Sprouts", ["sprouts", "moong sprouts"], "cup", 100, 100, 7, 15, 0.5],
    ["chilla", "Besan chilla", ["chilla", "cheela", "besan chilla"], "piece", 80, 150, 7, 18, 5],
    ["samosa", "Samosa", ["samosa", "samosas"], "piece", 100, 260, 4, 30, 14],
    ["maggi", "Instant noodles", ["maggi", "noodles", "instant noodles"], "pack", 70, 350, 8, 50, 13],
    ["tea", "Tea with milk & sugar", ["tea", "chai"], "cup", 150, 70, 2, 10, 2],
    ["coffee", "Coffee with milk & sugar", ["coffee", "filter coffee"], "cup", 150, 80, 2.5, 11, 2.5],
    ["buttermilk", "Buttermilk", ["buttermilk", "chaas", "majjiga", "mor"], "glass", 250, 40, 2.5, 4, 1.5],
    ["lassi", "Sweet lassi", ["lassi"], "glass", 250, 220, 7, 35, 6],
    ["pizza", "Pizza slice", ["pizza"], "slice", 110, 285, 12, 36, 10],
    ["burger", "Burger", ["burger"], "piece", 200, 350, 17, 40, 14],
    // sweets
    ["gulabjamun", "Gulab jamun", ["gulab jamun", "gulabjamun", "jamun"], "piece", 50, 150, 2, 22, 6],
    ["jalebi", "Jalebi (2 pieces)", ["jalebi", "jalebis"], "2 pcs", 50, 200, 1, 30, 8],
    ["rasgulla", "Rasgulla", ["rasgulla", "rosogolla", "rasgolla"], "piece", 50, 120, 3, 25, 1],
    ["ladoo", "Ladoo", ["ladoo", "laddu", "laddoo", "besan ladoo", "motichoor"], "piece", 40, 180, 3, 22, 9],
    ["kheer", "Kheer / payasam", ["kheer", "payasam", "rice pudding"], "cup", 200, 270, 8, 40, 8],
    ["halwa", "Halwa", ["halwa", "sooji halwa", "gajar halwa", "sheera"], "cup", 150, 400, 5, 55, 18],
    ["icecream", "Ice cream", ["ice cream", "icecream", "kulfi"], "scoop", 70, 140, 2.5, 16, 7.5],
    ["chocolate", "Chocolate bar", ["chocolate", "chocolate bar", "dairy milk", "kitkat", "snickers"], "bar", 40, 210, 3, 24, 12],
    ["cake", "Cake slice", ["cake", "pastry", "cake slice"], "slice", 80, 300, 4, 40, 14],
    ["donut", "Doughnut", ["donut", "doughnut"], "piece", 60, 250, 3, 30, 13],
    ["chikki", "Chikki", ["chikki", "peanut chikki", "gajak"], "piece", 30, 150, 4, 18, 7],
    ["sugar", "Sugar (teaspoon)", ["sugar", "teaspoon of sugar", "tsp sugar", "spoon of sugar"], "tsp", 4, 16, 0, 4, 0],
    // drinks
    ["cola", "Soft drink (can)", ["cola", "coke", "pepsi", "sprite", "soft drink", "soda", "thums up", "fanta"], "can", 330, 140, 0, 35, 0],
    ["juice", "Packaged juice", ["juice", "fruit juice", "frooti", "maaza", "packaged juice"], "glass", 250, 115, 0.5, 28, 0],
    ["energydrink", "Energy drink", ["energy drink", "red bull", "monster", "sting"], "can", 250, 110, 0, 28, 0],
    ["milkshake", "Milkshake", ["milkshake", "shake", "cold coffee"], "glass", 300, 300, 9, 45, 9],
    // snacks
    ["chips", "Chips (small pack)", ["chips", "crisps", "lays", "kurkure", "namkeen"], "pack", 30, 160, 2, 15, 10],
    ["biscuits", "Sweet biscuits (4)", ["biscuits", "biscuit", "cookies", "cookie", "parle g", "bourbon"], "4 pcs", 40, 190, 2.5, 28, 8],
    ["pakora", "Pakora / bhajji", ["pakora", "pakoda", "bhaji", "bhajji", "bajji"], "100 g", 100, 300, 6, 25, 20],
    ["vadapav", "Vada pav", ["vada pav", "vadapav", "wada pav"], "piece", 150, 300, 6, 40, 13],
    ["panipuri", "Pani puri (6)", ["pani puri", "golgappa", "puchka", "panipuri"], "6 pcs", 120, 210, 4, 32, 8],
    ["fries", "French fries", ["fries", "french fries", "finger chips"], "medium", 115, 365, 4, 48, 17],
    ["noodles", "Hakka noodles", ["noodles", "hakka noodles", "chowmein", "chow mein"], "plate", 250, 450, 10, 65, 16],
    ["friedrice", "Fried rice", ["fried rice"], "plate", 250, 420, 9, 60, 15],
    // fruit and plain carbs (their sugar is natural, not counted as added sugar)
    ["mango", "Mango", ["mango", "mangoes", "aam"], "piece", 200, 120, 1.6, 30, 0.8],
    ["orange", "Orange", ["orange", "oranges", "santra", "mosambi"], "piece", 130, 60, 1.2, 15, 0.2],
    ["dates", "Dates (3)", ["dates", "khajur"], "3 pcs", 24, 70, 0.6, 18, 0],
    ["sweetpotato", "Sweet potato", ["sweet potato", "shakarkandi"], "piece", 150, 130, 2.4, 30, 0.2],
  ].map(([id, name, aliases, serving, grams, kcal, p, c, f]) => ({ id, name, aliases, serving, grams, kcal, p, c, f,
      sugar: (EXTRA[id] || [0])[0], junk: !!(EXTRA[id] || [])[1] }));

  const KEY = "cheyme.food.v1";
  // The game's day, 04:00 to 04:00 local (the same as Engine.dayKey). It used the UTC date, which put meals eaten after
  // midnight in India on the wrong day.
  const dayKey = (d = new Date()) => { const x = new Date(d.getTime() - 4 * 36e5);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  let S = load();
  function load() {
    // saved data keeps every field it has; anything missing (a profile, the day log) takes its default
    try { const b = blank(), s = JSON.parse(localStorage.getItem(KEY)) || {};
      return { ...b, ...s, profile: { ...b.profile, ...(s.profile || {}) }, days: s.days || b.days }; } catch { return blank(); }
  }
  function blank() {
    return { profile: { sex: "male", age: 22, heightCm: 183, weightKg: 63, activity: "light", goal: "gain" }, days: {}, recent: [] };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }

  /* ---------- targets ----------
   * BMR: Mifflin–St Jeor. TDEE = BMR × activity. Goal adjusts calories.
   * Protein: 1.6 g/kg when training or gaining (range 1.2–2.2), 1.2 g/kg otherwise,
   *          never below ICMR-NIN's 0.83 g/kg.
   * BMI bands: Asian-Indian cut-offs (overweight from 23, obese from 25).
   */
  const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, athlete: 1.9 };
  const GOAL_KCAL = { gain: +350, maintain: 0, lose: -400 };
  function targets(p = S.profile) {
    const h = p.heightCm / 100, bmi = p.weightKg / (h * h);
    const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "female" ? -161 : 5);
    const tdee = bmr * (ACTIVITY[p.activity] || 1.375);
    let kcal = tdee + (GOAL_KCAL[p.goal] || 0);
    // Safety floor: never prescribe below BMR, and no deficit when BMI is low.
    if (bmi < 20 && p.goal === "lose") kcal = tdee;
    kcal = Math.max(kcal, bmr);
    const perKg = p.goal === "gain" || p.activity !== "sedentary" ? 1.6 : 1.2;
    const protein = Math.max(0.83, perKg) * p.weightKg;
    const fat = kcal * 0.25 / 9;
    const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);
    const band = bmi < 18.5 ? "Underweight" : bmi < 23 ? "Normal" : bmi < 25 ? "Overweight" : "Obese";
    return { bmi, band, bmr, tdee, kcal: Math.round(kcal / 10) * 10, protein: Math.round(protein), fat: Math.round(fat),
             carbs: Math.round(carbs), fibre: 30, waterL: Math.round(p.weightKg * 0.035 * 10) / 10,
             floorProtein: Math.round(0.83 * p.weightKg), safetyNote: bmi < 20 && p.goal === "lose" ? "No deficit at this BMI." : "" };
  }

  /* ---------- offline parser: "2 roti, 1 cup dal and 2 eggs" ---------- */
  const WORDNUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5, quarter: 0.25, double: 2 };
  const UNIT = /\b(g|gm|gms|grams?|ml|cups?|bowls?|plates?|glass(?:es)?|scoops?|slices?|pcs?|pieces?|tbsp|tablespoons?|katori)\b/;
  const aliasIndex = DB.flatMap(f => f.aliases.map(a => [a, f])).sort((a, b) => b[0].length - a[0].length);

  function match(text) {
    const t = " " + text.toLowerCase().replace(/[^a-z0-9 ]/g, " ") + " ";
    for (const [alias, f] of aliasIndex) if (t.includes(" " + alias + " ")) return f;
    return null;
  }
  function parse(text) {
    const chunks = text.toLowerCase().split(/,|\+|\band\b|\bwith\b|\n|;/).map(s => s.trim()).filter(Boolean);
    const items = [], unknown = [];
    for (const ch of chunks) {
      const f = match(ch);
      if (!f) { unknown.push(ch); continue; }
      let qty = 1;
      const num = ch.match(/(\d+(?:\.\d+)?)/), word = ch.match(/\b(a|an|one|two|three|four|five|six|half|quarter|double)\b/);
      if (num) qty = parseFloat(num[1]); else if (word) qty = WORDNUM[word[1]];
      const unit = (ch.match(UNIT) || [])[1] || "";
      let servings = qty;
      if (/^(g|gm|gms|grams?|ml)$/.test(unit)) servings = qty / f.grams;          // weight given
      if (servings > 30) servings = qty / f.grams;                                    // "200 paneer" means grams
      items.push(item(f, servings, "table"));
    }
    return { items, unknown };
  }
  function item(f, servings, src) {
    const r = x => Math.round(x * servings * 10) / 10;
    return { foodId: f.id, name: f.name, servings: Math.round(servings * 100) / 100, serving: f.serving,
             kcal: Math.round(f.kcal * servings), p: r(f.p), c: r(f.c), f: r(f.f), sugar: r(f.sugar || 0), junk: !!f.junk, src };
  }

  /* AI items: use the table when the food is known, otherwise keep the (bounded) estimate. */
  function fromAi(aiItems) {
    const clampN = (v, max) => Math.max(0, Math.min(max, Number(v) || 0));
    return aiItems.slice(0, 15).map(a => {
      const f = match(a.name || "");
      if (f) {
        const grams = Number(a.grams) || 0;
        return item(f, grams ? grams / f.grams : clampN(a.quantity, 20) || 1, "table");
      }
      return { foodId: null, name: String(a.name || "Food").slice(0, 40), servings: clampN(a.quantity, 20) || 1, serving: a.unit || "serving",
               kcal: Math.round(clampN(a.kcal, 2500)), p: clampN(a.protein_g, 150), c: clampN(a.carbs_g, 400), f: clampN(a.fat_g, 200),
               sugar: clampN(a.sugar_g, 200), junk: a.junk === true, src: "ai" };
    });
  }

  /* ---------- day log ---------- */
  const today = () => (S.days[dayKey()] ||= []);
  function add(items) {
    const d = today(); const meal = Date.now();
    for (const it of items) { d.push({ ...it, meal }); if (it.foodId) S.recent = [it.foodId, ...S.recent.filter(x => x !== it.foodId)].slice(0, 8); }
    save();
  }
  function remove(i) { today().splice(i, 1); save(); }
  /** An entry's added sugar and junk flag: its own values, or for entries saved before these existed, the table's. */
  function sugarOf(x) { if (x.sugar != null) return x.sugar; const f = x.foodId && DB.find(d => d.id === x.foodId); return f ? (f.sugar || 0) * (x.servings || 1) : 0; }
  function junkOf(x) { if (x.junk != null) return x.junk; const f = x.foodId && DB.find(d => d.id === x.foodId); return !!(f && f.junk); }
  function totalsFor(d) {
    const sum = k => Math.round(d.reduce((a, x) => a + (x[k] || 0), 0) * 10) / 10;
    return { kcal: sum("kcal"), p: sum("p"), c: sum("c"), f: sum("f"), meals: new Set(d.map(x => x.meal)).size, entries: d.length,
             sugar: Math.round(d.reduce((a, x) => a + sugarOf(x), 0) * 10) / 10,
             junkKcal: Math.round(d.reduce((a, x) => a + (junkOf(x) ? x.kcal || 0 : 0), 0)) };
  }
  function totals() { return totalsFor(today()); }
  function totalsOn(k) { return totalsFor(S.days[k] || []); }
  function setProfile(p) { S.profile = { ...S.profile, ...p }; save(); }

  return { DB, ACTIVITY, GOAL_KCAL, get profile() { return S.profile; }, setProfile, targets, parse, fromAi, item, add, remove, totals, totalsOn, dayKey, sugarOf, junkOf,
           daysLogged: () => Object.keys(S.days).filter(k => (S.days[k] || []).length).sort(), logOn: k => S.days[k] || [],
           log: () => today(), recent: () => S.recent.map(id => DB.find(f => f.id === id)).filter(Boolean), byId: id => DB.find(f => f.id === id) };
})();

// Smart bilingual fuzzy search engine (Arabic + English)
// Handles Arabic letter normalization, typos (Damerau-Levenshtein), partial words, and event synonyms.

const CATEGORY_SYNONYMS = {
  venues: [
    "hall", "ballroom", "rooftop", "garden", "place", "wedding", "party", "gala", "hotel", "marquee", "space",
    "قاعة", "قاعه", "صالة", "صاله", "مكان", "فرح", "عرس", "زفاف", "زواج", "حفلة", "تراس", "حديقة", "خطوبة", "مناسبة",
  ],
  planners: [
    "planner", "organizer", "coordinator", "wedding", "corporate", "management", "event", "arrange",
    "منظم", "تنظيم", "تنسيق", "ادارة", "فعاليات", "اعراس", "حفلات", "تخطيط", "مشرف", "شركات",
  ],
  dresses: [
    "dress", "gown", "bridal", "bride", "couture", "wedding", "evening", "white", "veil", "fashion",
    "فستان", "فساتين", "عروس", "عروسة", "زفاف", "سهرة", "طرحة", "ازياء", "تفصيل", "عرس",
  ],
  decor: [
    "decor", "decoration", "flowers", "floral", "roses", "lighting", "lights", "stage", "arch", "bouquet", "bloom",
    "ديكور", "تزيين", "زينة", "ورد", "ورود", "زهور", "اضاءة", "انارة", "كوشة", "مسرح", "شموع", "باقة",
  ],
  menswear: [
    "suit", "tuxedo", "tux", "groom", "men", "mens", "formal", "tailor", "bespoke", "jacket",
    "بدلة", "بدل", "توكسيدو", "عريس", "رجال", "رجالي", "رسمي", "رسمية", "سموكن", "تفصيل",
  ],
  catering: [
    "food", "catering", "buffet", "dinner", "menu", "chef", "dessert", "drinks", "photo", "photography", "video", "camera",
    "ضيافة", "طعام", "اكل", "بوفيه", "عشاء", "حلويات", "تصوير", "فيديو", "كاميرا", "مصور", "مطبخ", "تقديم",
  ],
};

/**
 * Normalizes Arabic & English text for forgiving comparison.
 */
export function normalizeText(str = "") {
  return String(str)
    .toLowerCase()
    // Strip Arabic diacritics & tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    // Unify Arabic Alef forms
    .replace(/[أإآٱ]/g, "ا")
    // Unify Teh Marbuta -> Heh
    .replace(/ة/g, "ه")
    // Unify Alef Maksura -> Yeh
    .replace(/ى/g, "ي")
    // Unify Hamza on Waw/Yeh
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    // Replace punctuation with spaces
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripArabicDefinite(token) {
  if (token.length > 3 && token.startsWith("ال")) {
    return token.slice(2);
  }
  return token;
}

/**
 * Damerau-Levenshtein edit distance (supports substitutions, insertions, deletions, adjacent swaps).
 */
function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

/**
 * Checks if query token characters appear in order inside target (e.g. "flwrs" -> "flowers").
 */
function isOrderedSubsequence(query, target) {
  if (query.length < 3 || target.length < query.length) return false;
  let qi = 0;
  for (let ti = 0; ti < target.length && qi < query.length; ti++) {
    if (query[qi] === target[ti]) qi++;
  }
  return qi === query.length;
}

/**
 * Scores how well a single query token matches a single candidate word (0..100).
 */
function scoreWordPair(rawQuery, rawWord) {
  if (!rawQuery || !rawWord) return 0;

  const q = stripArabicDefinite(rawQuery);
  const w = stripArabicDefinite(rawWord);

  if (q === w || rawQuery === rawWord) return 100;
  if (w.startsWith(q) || rawWord.startsWith(rawQuery)) return 90;
  if (q.length >= 2 && w.includes(q)) return 80;

  // Typo tolerance with strict similarity floor to avoid unrelated false positives
  const maxEdits = q.length <= 3 ? 1 : q.length <= 8 ? 2 : 3;
  const distFull = editDistance(q, w);
  if (distFull <= maxEdits) {
    const similarity = 1 - distFull / Math.max(q.length, w.length);
    if (similarity >= 0.62) {
      return Math.round(45 + similarity * 40);
    }
  }

  // Compare against prefix slice when user typed a typo-ridden prefix of a longer word
  if (w.length > q.length && q.length >= 4) {
    const prefixSlice = w.slice(0, q.length + 1);
    const distPrefix = editDistance(q, prefixSlice);
    if (distPrefix <= Math.min(2, maxEdits)) {
      const sim = 1 - distPrefix / prefixSlice.length;
      if (sim >= 0.65) {
        return Math.round(40 + sim * 38);
      }
    }
  }

  // Consonant-skeleton / missing-vowel subsequence (e.g. "flwrs" -> "flowers", "كرستل" -> "كريستال")
  if (isOrderedSubsequence(q, w) && q.length / w.length >= 0.6) {
    return 62;
  }

  return 0;
}

function bestTokenScore(queryToken, fieldText) {
  const normField = normalizeText(fieldText);
  if (!normField) return { score: 0, exact: false };
  const qNorm = stripArabicDefinite(queryToken);
  if (normField.includes(queryToken) || (qNorm.length >= 2 && normField.includes(qNorm))) {
    return { score: 92, exact: true };
  }

  const words = normField.split(" ");
  let best = 0;
  for (const w of words) {
    const s = scoreWordPair(queryToken, w);
    if (s > best) best = s;
    if (best >= 100) break;
  }
  return { score: best, exact: best >= 90 };
}

/**
 * Performs smart ranked bilingual fuzzy search over services.
 * @returns {{ service: object, score: number, isFuzzy: boolean }[]}
 */
export function smartSearchServices(services, categories, rawQuery) {
  const normQuery = normalizeText(rawQuery);
  if (!normQuery) {
    return services.map((service) => ({ service, score: 100, isFuzzy: false }));
  }

  const tokens = normQuery.split(" ").filter(Boolean);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const ranked = [];

  for (const service of services) {
    const cat = categoryMap.get(service.categoryId);
    const synonyms = CATEGORY_SYNONYMS[service.categoryId] || [];

    const fields = [
      { text: `${service.title.en} ${service.title.ar}`, weight: 1.35 },
      { text: `${service.code}`, weight: 1.2 },
      { text: `${cat?.title?.en || ""} ${cat?.title?.ar || ""} ${cat?.shortLabel?.en || ""} ${cat?.shortLabel?.ar || ""}`, weight: 1.05 },
      { text: `${service.location.en} ${service.location.ar}`, weight: 0.95 },
      { text: `${(service.amenities?.en || []).join(" ")} ${(service.amenities?.ar || []).join(" ")}`, weight: 0.85 },
      { text: `${service.description.en} ${service.description.ar}`, weight: 0.75 },
      { text: synonyms.join(" "), weight: 0.8 },
    ];

    let totalScore = 0;
    let matchedTokens = 0;
    let anyExact = false;

    for (const token of tokens) {
      let tokenBest = 0;
      let tokenExact = false;

      for (const f of fields) {
        const res = bestTokenScore(token, f.text);
        const weighted = res.score * f.weight;
        if (weighted > tokenBest) {
          tokenBest = weighted;
          tokenExact = res.exact;
        }
      }

      if (tokenBest >= 42) {
        matchedTokens++;
        totalScore += tokenBest;
        if (tokenExact) anyExact = true;
      }
    }

    // Match if at least half of multi-word query tokens matched, or single token matched cleanly
    const requiredMatches = tokens.length <= 1 ? 1 : Math.ceil(tokens.length * 0.5);
    if (matchedTokens >= requiredMatches) {
      const avgScore = totalScore / tokens.length;
      const coverageBonus = (matchedTokens / tokens.length) * 15;
      const exactBonus = anyExact ? 25 : 0;
      ranked.push({
        service,
        score: avgScore + coverageBonus + exactBonus,
        isFuzzy: !anyExact,
      });
    }
  }

  ranked.sort((a, b) => b.score - a.score || b.service.rating - a.service.rating);
  return ranked;
}

/**
 * Also ranks matching categories for smart quick chips in SearchModal.
 */
export function smartSearchCategories(categories, rawQuery) {
  const normQuery = normalizeText(rawQuery);
  if (!normQuery) return categories;

  const tokens = normQuery.split(" ").filter(Boolean);
  const scored = [];

  for (const cat of categories) {
    const text = `${cat.title.en} ${cat.title.ar} ${cat.shortLabel.en} ${cat.shortLabel.ar} ${cat.desc.en} ${cat.desc.ar} ${(CATEGORY_SYNONYMS[cat.id] || []).join(" ")}`;
    let best = 0;
    for (const tok of tokens) {
      const res = bestTokenScore(tok, text);
      if (res.score > best) best = res.score;
    }
    if (best >= 50) {
      scored.push({ cat, score: best });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.length > 0 ? scored.map((s) => s.cat) : categories;
}

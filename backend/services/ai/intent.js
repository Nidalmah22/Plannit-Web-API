// What the message asks for, read from its own words. A free model sometimes records
// nothing, and the cards with their booking button must not depend on that.
const { fold } = require("./details");

// Arabic words allow the usual attached letters: و، ف، ب، ل، ال، لل، هال، ع
const ar = (words) => `(?:^|[^\\u0621-\\u064A])[وف]?(?:[بلكع]|هال|عال|بال|لل)?(?:ال)?(?:${words})(?![\\u0621-\\u064A])`;
const en = (words) => `\\b(?:${words})\\b`;

// Matched after fold(): no hamza forms, ة is ه
const SERVICE_WORDS = {
  venues: [ar("قاعه|قاعات|صاله|صالات"), en("halls?|venues?|qa3a|qaa?3at")],
  videography: [ar("فيديو"), en("videos?|videograph\\w*")],
  photography: [ar("(?:تصوير|مصور|مصورين|مصوره|يصور|يصورنا)(?! (?:ال)?فيديو)"), en("photo\\w*|musawer|taswir|tasweer")],
  catering: [ar("ضيافه|اكل|بوفيه"), en("catering|buffet|food")],
  "cakes-sweets": [ar("كيك|كيكه|جاتو|حلويات"), en("cakes?|sweets")],
  flowers: [ar("ورد|ورود|زهور"), en("flowers?")],
  "djs-music": [ar("دي ?جي|موسيقي|فرقه|زفه"), en("dj|music")],
  decor: [ar("ديكور|كوشه|تزيين"), en("decor\\w*")],
  dresses: [ar("فستان|فساتين|بدله عروس|بدله العروس"), en("dress\\w*")],
  menswear: [ar("بدله(?! (?:ال)?عروس)|بدلات"), en("suits?")],
  "beauty-makeup": [ar("ميكب|ميك اب|مكياج|تجميل"), en("makeup|beauty")],
  invitations: [ar("دعوات|كروت"), en("invitations?")],
  transportation: [ar("سياره|سيارات|باص|باصات|مواصلات"), en("cars?|bus|transport\\w*")],
  studios: [ar("استوديو"), en("studios?")],
  planners: [ar("منظم|منظمه"), en("planners?")],
};
const PATTERNS = Object.entries(SERVICE_WORDS).map(([slug, [arabic, english]]) => [slug, new RegExp(`${arabic}|${english}`)]);

// Dropped or already arranged: the model decides what those mean
const DROPPING = new RegExp(`${ar("بطلت|بطلنا|شيل|شيلو|بدون|بلاش|الغي|الغينا|لغينا|عنا|عندنا")}|مش (?:بدي|بدنا|لازم)|ما (?:بدي|بدنا)|${en("no|without|cancel|remove")}`);
const SHOW = new RegExp(`${ar("فرجيني|فرجينا|ورجيني|اعرض|اعرضلي|احجز|احجزلي|احجزلنا|ازرار|زر|ارخص|غيرها|غيرهم|خيارات|المجموع")}|${en("show|book|cheaper|cheapest|options|total")}`);

/** @returns {{services: string[], show: boolean}} */
function readRequest(message) {
  const text = fold(message);
  return {
    services: DROPPING.test(text) ? [] : PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([slug]) => slug),
    show: SHOW.test(text),
  };
}

module.exports = { readRequest };

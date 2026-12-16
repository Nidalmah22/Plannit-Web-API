// Central API layer — all backend integration points live here.
const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const REQUEST_TIMEOUT_MS = 25000;

async function fetchWithTimeout(url, options = {}, timeout = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends conversation messages to the PLANNIT FastAPI backend (/api/chat).
 * @param {{ role: "user" | "assistant", content: string }[]} messages
 * @param {"en" | "ar"} language
 * @returns {Promise<{ reply: string, mode: "live" | "demo" }>}
 */
export async function sendChat(messages, language) {
  try {
    const response = await fetchWithTimeout(`${API_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, language }),
    });

    if (!response.ok) {
      throw new Error(`Chat request failed (${response.status})`);
    }

    const data = await response.json();
    if (!data?.reply) {
      throw new Error("Empty reply from server");
    }

    return { reply: data.reply, mode: "live" };
  } catch (err) {
    // Graceful smart fallback when local backend is offline (preview/demo mode)
    const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content || "";
    return {
      reply: generateDemoPlannerReply(lastUser, language),
      mode: "demo",
      offlineError: err?.message || "Backend unavailable",
    };
  }
}

function generateDemoPlannerReply(prompt, language) {
  const text = prompt.toLowerCase();
  const isAr = language === "ar" || /[\u0600-\u06FF]/.test(prompt);

  if (text.includes("budget") || text.includes("ميزان")) {
    return isAr
      ? "توزيع الميزانية المثالي لمناسبة متكاملة:\n• القاعة والضيافة: 45%\n• الديكور والإضاءة: 20%\n• التصوير والفيديو: 15%\n• الأزياء والتنسيق: 12%\n• احتياطي طوارئ: 8%\n\nكم الميزانية التقديرية وعدد الضيوف عشان أرشّحلك أفضل القاعات المتاحة؟"
      : "Here's a balanced event budget blueprint:\n• Venue & Catering: 45%\n• Decor & Celestial Lighting: 20%\n• Photography & Cinema: 15%\n• Attire & Coordination: 12%\n• Contingency Buffer: 8%\n\nShare your estimated budget & guest count and I'll shortlist matching PLANNIT venues!";
  }

  if (text.includes("outdoor") || text.includes("خارج")) {
    return isAr
      ? "الأجواء الخارجية تحت النجوم اختيار رائع! أنصحك بـ «قاعة وتراس نيبولا السماوي» بسقفها الزجاجي المفتوح، مع إضاءة دافئة وتنسيق زهور من «أرتيزان بلوم». هل تفضلين موعداً مسائياً وكم عدد الضيوف التقريبي؟"
      : "An outdoor starlit setting is magical! I recommend checking out **The Nebula Rooftop Ballroom** (retractable glass sky roof) paired with **Artisan Bloom Florals & Lighting**. Roughly how many guests are you expecting?";
  }

  if (text.includes("indoor") || text.includes("داخل")) {
    return isAr
      ? "للمناسبات الداخلية الفاخرة، «قاعة كريستال ماركي الكبرى» مثالية وتتسع حتى 450 ضيفاً مع إضاءة سقف نجومية وجناح VIP. هل تحب نضيف منظم فعاليات كامل مثل «اللمسة الذهبية»؟"
      : "For an upscale indoor celebration, **Crystal Marquee Grand Hall** (up to 450 guests, starlit ceiling & VIP suite) is a standout match. Would you like to pair it with full coordination from **Golden Touch Event Planners**?";
  }

  if (text.includes("guest") || text.includes("ضيوف") || text.includes("قائمة")) {
    return isAr
      ? "لتنظيم قائمة الضيوف بسلاسة:\n1. قسّم القائمة إلى (عائلة، أصدقاء، عمل، VIP).\n2. أرسل بطاقات تأكيد الحضور قبل 4 أسابيع.\n3. احسب 10% هامش مرونة للمقاعد.\n\nكم عدد الضيوف المتوقع لمناسبتك؟"
      : "Smart Guest List strategy:\n1. Group guests into Family, Friends, Colleagues & VIP.\n2. Send RSVP invites 4 weeks ahead.\n3. Keep a 10% seating buffer.\n\nHow many guests are you planning to invite?";
  }

  if (text.includes("catering") || text.includes("ضياف")) {
    return isAr
      ? "بخصوص الضيافة، «فيلفيت تيبل» يقدمون محطات طهي حي وقوائم مخصصة (35–85$ للضيف). هل تفضّل بوفيه مفتوح أم عشاء رسمي على الطاولات؟"
      : "For gourmet dining, **Velvet Table Gourmet Catering** offers live cooking stations and tailored menus ($35–$85/guest). Do you prefer an interactive buffet or plated fine dining?";
  }

  return isAr
    ? "فكرة جميلة جداً! عشان أجهّز لك خطة دقيقة ومخصصة:\n1. ما نوع المناسبة (زفاف، خطوبة، حفل تخرج، شركة)؟\n2. كم عدد الضيوف التقديري؟\n3. ما التاريخ أو الشهر المقترح؟\n\nويمكنك أيضاً الضغط على «أحدث الخدمات» بالأسفل لاختيار أي قاعة أو مزود وسؤالي عنه مباشرة."
    : "Love that direction! To build your tailored PLANNIT plan, tell me:\n1. What type of event are we celebrating?\n2. Estimated guest count?\n3. Target date or month?\n\nYou can also tap **Latest Services** below to pick any venue or vendor and ask me to compare options!";
}

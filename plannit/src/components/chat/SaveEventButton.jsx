import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppData } from "../../context/AppDataContext";
import { useLanguage } from "../../context/LanguageContext";
import { budgetApi } from "../../services/budgetApi";
import { eventsApi } from "../../services/eventsApi";

// The site has five event types; the other wedding occasions are saved as "other"
const SITE_TYPES = { wedding: "WEDDING", engagement: "ENGAGEMENT", graduation: "GRADUATION", birthday: "BIRTHDAY" };

/** Saves what the chat knows into "My events", or opens the event already saved for that day. */
export default function SaveEventButton({ details, title, cityName }) {
  const { language } = useLanguage();
  const { pushToast } = useAppData();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const ar = language === "ar";

  const save = async () => {
    setSaving(true);
    try {
      const eventType = SITE_TYPES[details.eventType] || "OTHER";
      const { events } = await eventsApi.list({ type: eventType, limit: 100 });
      let event = events.find((e) => e.title === title && (e.date || "").slice(0, 10) === (details.date || ""));
      if (!event) {
        ({ event } = await eventsApi.create({ title, eventType, date: details.date || null, location: cityName || null }));
        if (details.budget) await budgetApi.setBudget(event.id, { totalAmount: String(details.budget), currency: "JOD" });
      }
      navigate(`/events/${event.id}`);
    } catch (err) {
      console.error(err);
      pushToast(ar ? "ما انحفظت المناسبة، جرّب مرة ثانية." : "The event was not saved. Please try again.");
      setSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={save}
      disabled={saving}
      className="rounded-full px-3 py-1 text-xs font-bold bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white disabled:opacity-60"
    >
      {ar ? "احفظها بمناسباتي" : "Save to My events"}
    </button>
  );
}

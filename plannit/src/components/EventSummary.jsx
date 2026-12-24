import { useLanguage } from "../context/LanguageContext";
import SaveEventButton from "./chat/SaveEventButton";

const NAMES = {
  eventType: {
    wedding: ["Wedding", "عرس"], engagement: ["Engagement", "خطوبة"], henna: ["Henna", "حنّا"],
    graduation: ["Graduation", "تخرّج"], birthday: ["Birthday", "عيد ميلاد"], talbeh: ["Talbeh", "طلبة"],
    jaha: ["Jaha", "جاهة"], katb_kitab: ["Katb Kitab", "كتب كتاب"], sahra: ["Sahra", "سهرة"],
    ghada: ["Wedding lunch", "غدا العرس"],
  },
  city: {
    amman: ["Amman", "عمّان"], irbid: ["Irbid", "إربد"], zarqa: ["Zarqa", "الزرقاء"], balqa: ["Balqa", "البلقاء"],
    madaba: ["Madaba", "مادبا"], karak: ["Karak", "الكرك"], tafilah: ["Tafilah", "الطفيلة"], maan: ["Ma'an", "معان"],
    aqaba: ["Aqaba", "العقبة"], jerash: ["Jerash", "جرش"], ajloun: ["Ajloun", "عجلون"], mafraq: ["Mafraq", "المفرق"],
  },
  services: {
    venues: ["Venue", "قاعة"], photography: ["Photography", "تصوير"], videography: ["Videography", "فيديو"],
    dresses: ["Wedding dress", "فستان"], menswear: ["Men's suit", "بدلة"], "beauty-makeup": ["Beauty", "تجميل"],
    decor: ["Decoration", "ديكور"], catering: ["Catering", "ضيافة"], "cakes-sweets": ["Cakes & sweets", "كيك وحلويات"],
    flowers: ["Flowers", "ورد"], "djs-music": ["DJ & music", "دي جي"], studios: ["Studio", "استوديو"],
    planners: ["Planner", "منظّم حفلات"], invitations: ["Invitations", "دعوات"], transportation: ["Transport", "مواصلات"],
  },
};

/** What the assistant remembers about the event, so the user can see it and correct it. */
export default function EventSummary({ details }) {
  const { language } = useLanguage();
  const ar = language === "ar";
  const name = (group, key) => NAMES[group][key]?.[ar ? 1 : 0] || key;
  const { eventType, city, date, guests, budget, services = [] } = details;

  const chips = [
    eventType && name("eventType", eventType),
    city && name("city", city),
    date &&
      new Date(`${date}T00:00:00Z`).toLocaleDateString(ar ? "ar-JO-u-nu-latn" : "en-GB", {
        timeZone: "UTC", weekday: "short", day: "numeric", month: "long",
      }),
    guests && (ar ? `${guests} معزوم` : `${guests} guests`),
    budget && (ar ? `${budget} دينار` : `${budget} JOD`),
    ...services.map((service) => name("services", service)),
  ].filter(Boolean);

  if (!chips.length) return null;

  return (
    <ul
      aria-label={ar ? "تفاصيل مناسبتك" : "Your event details"}
      className="flex flex-wrap gap-1.5 px-4 py-2 shrink-0 border-b border-gray-100 dark:border-purple-500/20 bg-white/80 dark:bg-[#160c32]/70"
    >
      {chips.map((chip) => (
        <li
          key={chip}
          className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold bg-purple-50 text-[#6b2bc0] dark:bg-purple-500/20 dark:text-purple-100"
        >
          {chip}
        </li>
      ))}
      {eventType && (
        <li>
          <SaveEventButton
            details={details}
            title={[name("eventType", eventType), city && name("city", city)].filter(Boolean).join(ar ? "، " : ", ")}
            cityName={city && name("city", city)}
          />
        </li>
      )}
    </ul>
  );
}

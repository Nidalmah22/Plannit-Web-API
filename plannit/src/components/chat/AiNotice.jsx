import { useState } from "react";
import { useLanguage } from "../../context/LanguageContext";

const storageKey = (userId) => `plannit_ai_notice_${userId}`;

// Remembered per account on this browser
export function useAiConsent(userId) {
  const [accepted, setAccepted] = useState(() => Boolean(localStorage.getItem(storageKey(userId))));
  const accept = () => {
    localStorage.setItem(storageKey(userId), new Date().toISOString());
    setAccepted(true);
  };
  return [accepted, accept];
}

const TEXT = {
  ar: {
    body: "رسائلك بتنبعت لمزود ذكاء اصطناعي خارجي حتى يرد عليك. أرقام الهواتف والإيميلات بنحذفها قبل الإرسال، فلا تكتب معلومات حساسة. المحادثة بتنحفظ بحسابك وبتقدر تمسحها من زر «محادثة جديدة».",
    accept: "موافق",
  },
  en: {
    body: "Your messages are sent to an external AI provider so it can answer. Phone numbers and emails are removed first; please do not write sensitive information. The conversation is saved to your account and you can clear it with the new chat button.",
    accept: "I agree",
  },
};

export default function AiNotice({ onAccept }) {
  const { language } = useLanguage();
  const text = TEXT[language] || TEXT.en;
  return (
    <div role="note" dir="auto" className="mx-4 mt-3 shrink-0 rounded-2xl border border-purple-200 dark:border-purple-500/30 bg-white dark:bg-[#190f36] p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
      <p className="flex-1 text-xs leading-relaxed text-gray-700 dark:text-purple-100">{text.body}</p>
      <button type="button" onClick={onAccept} className="shrink-0 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#6036de] to-[#9b2fd9]">
        {text.accept}
      </button>
    </div>
  );
}

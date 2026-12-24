import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import { listingPrice, listingTitle } from "../i18n/providerMessages";
import { listingsApi } from "../services/listingsApi";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { CosmicStarfield } from "../components/CosmicBackdrop";
import AiNotice, { useAiConsent } from "../components/chat/AiNotice";
import ChatSuggestions from "../components/chat/ChatSuggestions";
import EventSummary from "../components/EventSummary";
import LanguageButton from "../components/LanguageButton";
import ThemeButton from "../components/ThemeButton";
import {
  BackIcon,
  ChevronRightIcon,
  ImageIcon,
  MicIcon,
  PlusIcon,
  RefreshIcon,
  SparklesIcon,
  XIcon,
} from "../components/Icons";
import { clearChatHistory, getChatHistory, noteChatBooking, sendChat } from "../services/api";
import { FALLBACK_IMG, handleImgError } from "../utils/images";
import logo2 from "../assets/logo2.png";

const timeOf = (date) => date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const nowTime = () => timeOf(new Date());
// Added to a message so the assistant knows about an image it cannot see
const IMAGE_NOTE = "\n[attached image]";
const quickIcons = ["📍", "✨", "ℹ️"];

const promptTemplates = {
  en: [
    "Help me plan my wedding in Amman",
    "I have 1500 JOD for an engagement, how should I split it?",
    "How do I send a booking request?",
    "Suggest a task timeline before the event day",
  ],
  ar: [
    "ساعدني أرتب لعرس بعمان",
    "معي 1500 دينار للخطوبة، كيف أوزعهم؟",
    "كيف ببعت طلب حجز؟",
    "اقترح علي مهام لازم أخلصها قبل المناسبة",
  ],
};

export default function Chat() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { pushToast } = useAppData();
  const navigate = useNavigate();
  const location = useLocation();

  const [consented, acceptNotice] = useAiConsent(user?.id);
  const [messages, setMessages] = useState(() => [
    { id: 1, sender: "ai", kind: "greeting", time: nowTime() },
  ]);
  const [details, setDetails] = useState({}); // the event as the server remembers it
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);
  const [attachedImg, setAttachedImg] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [servicesDrawerOpen, setServicesDrawerOpen] = useState(false);
  const [listings, setListings] = useState(null); // null = loading

  const nextId = useRef(2);
  const endRef = useRef(null);
  const fileInputRef = useRef(null);
  const consumedPromptRef = useRef(false);
  const sendingRef = useRef(false);
  const chatRef = useRef(0); // changes on "new chat", so a late reply is not added to it

  const getText = (msg) => {
    if (msg.kind === "greeting") return t.aiGreeting;
    if (msg.kind === "error") return t.aiError;
    if (msg.kind === "busy") return t.aiBusy;
    if (msg.kind === "unavailable") return t.aiUnavailable;
    return msg.text;
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // The saved conversation is shown under the greeting
  useEffect(() => {
    let active = true;
    const chat = chatRef.current;
    getChatHistory()
      .then(({ messages: saved, details: known }) => {
        if (!active || chat !== chatRef.current) return;
        setDetails(known || {});
        setMessages((prev) => [
          prev[0],
          ...saved.map((m) => ({
            id: m.id,
            sender: m.role === "user" ? "user" : "ai",
            text: m.content.replace(IMAGE_NOTE, ""),
            suggestions: m.suggestions,
            time: timeOf(new Date(m.createdAt)),
          })),
        ]);
      })
      // Without the history the chat still works
      .catch((err) => console.error(err))
      .finally(() => active && setHistoryReady(true));
    return () => {
      active = false;
    };
  }, []);

  // Auto-send if user clicked "Ask AI About This" from a service card
  useEffect(() => {
    const initialPrompt = location.state?.initialPrompt;
    if (historyReady && consented && initialPrompt && !consumedPromptRef.current) {
      consumedPromptRef.current = true;
      handleSend(initialPrompt);
      navigate(location.pathname, { replace: true, state: {} });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, historyReady, consented]);

  useEffect(() => {
    if (!servicesDrawerOpen) return undefined;
    let active = true;
    setListings(null);
    listingsApi
      .search({ limit: 20 })
      .then((data) => active && setListings(data.listings))
      .catch(() => active && setListings([]));
    return () => {
      active = false;
    };
  }, [servicesDrawerOpen]);

  const handleSend = async (preset) => {
    const raw = typeof preset === "string" ? preset : inputValue;
    const text = raw.trim();
    if ((!text && !attachedImg) || sendingRef.current || !historyReady || !consented) return;
    sendingRef.current = true;
    const chat = chatRef.current;

    const finalText = text || (language === "ar" ? "ما رأيك بهذه الصورة للمناسبة؟" : "What do you think of this inspiration image for my event?");
    const userMsg = {
      id: nextId.current++,
      sender: "user",
      text: finalText,
      image: attachedImg,
      time: nowTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setAttachedImg(null);
    setTemplatesOpen(false);
    setIsLoading(true);

    const addAnswer = (fields) => {
      if (chat !== chatRef.current) return;
      setMessages((prev) => [...prev, { id: nextId.current++, sender: "ai", time: nowTime(), ...fields }]);
    };

    try {
      const result = await sendChat(userMsg.image ? `${finalText}${IMAGE_NOTE}` : finalText, language);
      if (chat === chatRef.current && result.details) setDetails(result.details);
      addAnswer(
        result.mode === "live"
          ? { text: result.reply, suggestions: result.suggestions }
          : { kind: "unavailable", retryPrompt: finalText, suggestions: result.suggestions }
      );
    } catch (err) {
      console.error(err);
      addAnswer({ kind: err?.status === 429 ? "busy" : "error", retryPrompt: finalText });
    } finally {
      if (chat === chatRef.current) {
        sendingRef.current = false;
        setIsLoading(false);
      }
    }
  };

  // Shown only after the server accepted the request
  const handleBooked = (booking, title) => {
    const text =
      language === "ar"
        ? `انبعت طلب الحجز لـ «${title}» بتاريخ ${booking.eventDate}. هلأ بانتظار رد صاحب المكان، وبتتابعه من «حجوزاتي».`
        : `Your booking request for "${title}" on ${booking.eventDate} was sent. It waits for the provider's reply; follow it in My bookings.`;
    setMessages((prev) => [...prev, { id: nextId.current++, sender: "ai", time: nowTime(), text }]);
    // The request is already sent; a failure here only loses the line after a reload
    noteChatBooking(booking.id, language).catch((err) => console.error(err));
  };

  const handleResetChat = async () => {
    // Waiting for a reply: it would be saved after the clear
    if (sendingRef.current) return;
    try {
      await clearChatHistory();
    } catch (err) {
      console.error(err);
      pushToast(t.aiError);
      return;
    }
    chatRef.current += 1;
    sendingRef.current = false;
    setIsLoading(false);
    setMessages([{ id: nextId.current++, sender: "ai", kind: "greeting", time: nowTime() }]);
    setDetails({});
    setAttachedImg(null);
  };

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAttachedImg(reader.result);
      pushToast(t.imageAttached);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      pushToast(t.voiceNotSupported);
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = language === "ar" ? "ar-JO" : "en-US";
      recognition.interimResults = false;
      setIsListening(true);
      pushToast(t.voiceListening);

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          setInputValue((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
      pushToast(t.voiceNotSupported);
    }
  };

  const backTarget = user?.role === "provider" ? "/provider" : "/home";

  return (
    <div className="h-[100dvh] w-full bg-[#f8f9fc] dark:bg-[#070414] flex flex-col relative overflow-hidden">
      <CosmicStarfield />

      {/* Centered Responsive Chat Shell */}
      <div className="relative z-10 flex-1 min-h-0 w-full max-w-4xl mx-auto md:my-4 md:rounded-3xl bg-[#f8f9fc] dark:bg-[#110828]/95 md:border border-gray-200/80 dark:border-purple-500/30 md:shadow-2xl flex flex-col overflow-hidden backdrop-blur-xl">
        {/* Header with AI Logo2 */}
        <header className="flex items-center justify-between px-4 py-3 bg-white/95 dark:bg-[#160c32]/90 border-b border-gray-100 dark:border-purple-500/20 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(backTarget)}
              className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 dark:text-purple-200 hover:bg-purple-50 dark:hover:bg-purple-500/20 hover:text-[#8c3ddd] transition"
              aria-label="Back"
            >
              <BackIcon className="w-5 h-5 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={handleResetChat}
              title={t.clearChat}
              aria-label={t.clearChat}
              className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-500/20 hover:text-[#8c3ddd] transition"
            >
              <RefreshIcon className="w-4 h-4" />
            </button>
          </div>

          {/* Centered AI Logo2 (transparent + soft cosmic glow in dark mode) */}
          <div className="flex flex-col items-center relative">
            <span
              className="pointer-events-none hidden dark:block absolute -inset-2 rounded-full bg-fuchsia-500/20 blur-lg"
              aria-hidden="true"
            />
            <img
              src={logo2}
              alt="PLANNIT AI"
              className="relative h-9 object-contain dark:brightness-[1.65] dark:saturate-[1.15] dark:drop-shadow-[0_0_14px_rgba(217,70,239,0.55)]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeButton />
            <LanguageButton />
          </div>
        </header>

        <EventSummary details={details} />
        {!consented && <AiNotice onAccept={acceptNotice} />}

        {/* Messages Feed */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#f8f9fc] dark:bg-[#0d0622]">
          {messages.map((msg, index) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === "ai" ? "items-start" : "items-end"}`}
            >
              <div
                className={`flex items-end gap-2 max-w-[88%] sm:max-w-[75%] ${
                  msg.sender === "ai" ? "flex-row" : "flex-row-reverse"
                }`}
              >
                {msg.sender === "ai" && (
                  <div className="w-8 h-8 shrink-0 rounded-full bg-gradient-to-br from-[#6036de] to-[#c026d3] text-white shadow-cosmic flex items-center justify-center text-xs">
                    <SparklesIcon className="w-4 h-4" />
                  </div>
                )}

                <div
                  dir="auto"
                  className={`p-3.5 rounded-2xl text-sm leading-relaxed shadow-sm whitespace-pre-wrap break-words ${
                    msg.sender === "ai"
                      ? "bg-gradient-to-br from-[#7b2fe0] to-[#9b2fd9] text-white rounded-es-sm"
                      : "bg-white dark:bg-[#1e1240] text-gray-800 dark:text-purple-50 border border-gray-200/80 dark:border-purple-500/25 rounded-ee-sm"
                  }`}
                >
                  {msg.image && (
                    <img
                      src={msg.image}
                      alt="Attachment"
                      className="rounded-xl mb-2 max-h-48 w-full object-cover"
                    />
                  )}
                  <p>{getText(msg)}</p>
                  {msg.kind === "unavailable" && (
                    <button
                      type="button"
                      onClick={() => navigate("/explore")}
                      className="mt-2 me-2 inline-flex items-center px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-bold"
                    >
                      {t.aiBrowse}
                    </button>
                  )}
                  {msg.retryPrompt && (
                    <button
                      type="button"
                      onClick={() => handleSend(msg.retryPrompt)}
                      className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-bold"
                    >
                      <RefreshIcon className="w-3.5 h-3.5" />
                      {t.aiRetry}
                    </button>
                  )}
                </div>
              </div>

              {msg.suggestions?.length > 0 && (
                <ChatSuggestions groups={msg.suggestions} details={details} onBooked={handleBooked} />
              )}

              <span className="text-[10px] text-gray-400 dark:text-purple-300/55 mt-1 px-10">
                {msg.time}
              </span>

              {index === 0 && historyReady && msg.kind === "greeting" && messages.length === 1 && (
                <div className="flex flex-wrap gap-2 mt-2 ms-10">
                  {t.quickReplies.map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => handleSend(label)}
                      className="px-3.5 py-2 border border-gray-200 dark:border-purple-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-white dark:bg-[#1b1038] text-gray-700 dark:text-purple-100 hover:border-[#8c3ddd] hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 transition shadow-sm"
                    >
                      {quickIcons[i]} {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-start gap-2">
              <div className="w-8 h-8 shrink-0 rounded-full bg-gradient-to-br from-[#6036de] to-[#c026d3] text-white shadow-cosmic flex items-center justify-center">
                <SparklesIcon className="w-4 h-4" />
              </div>
              <div className="px-4 py-3 rounded-2xl text-sm shadow-sm bg-gradient-to-r from-[#7b2fe0] to-[#9b2fd9] text-white flex items-center gap-2">
                <span>{t.aiThinking}</span>
                <span className="flex gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 bg-white/85 rounded-full animate-bounce" />
                  <span className="w-1.5 h-1.5 bg-white/85 rounded-full animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 bg-white/85 rounded-full animate-bounce [animation-delay:300ms]" />
                </span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </main>

        {/* Functional Quick Action Bar (Latest Services + Saved) */}
        <div className="px-4 pb-2 pt-1 flex gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setServicesDrawerOpen(true)}
            className="flex-1 bg-white dark:bg-[#190f36] py-2.5 rounded-xl text-xs font-bold text-gray-700 dark:text-purple-100 shadow-sm border border-gray-200/80 dark:border-purple-500/25 flex justify-between px-4 items-center hover:border-[#8c3ddd] transition"
          >
            {t.latestServ}
            <ChevronRightIcon className="w-4 h-4 text-[#8c3ddd] dark:text-fuchsia-300 rtl:rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => navigate("/saved")}
            className="flex-1 bg-white dark:bg-[#190f36] py-2.5 rounded-xl text-xs font-bold text-gray-700 dark:text-purple-100 shadow-sm border border-gray-200/80 dark:border-purple-500/25 flex justify-between px-4 items-center hover:border-[#8c3ddd] transition"
          >
            {t.savedQuick}
            <ChevronRightIcon className="w-4 h-4 text-[#8c3ddd] dark:text-fuchsia-300 rtl:rotate-180" />
          </button>
        </div>

        {/* Footer Input Area */}
        <footer className="p-3.5 sm:p-4 bg-white dark:bg-[#160c32] border-t border-gray-100 dark:border-purple-500/20 pb-safe relative shrink-0">
          {/* Templates Popover (+) */}
          {templatesOpen && (
            <div className="absolute bottom-full inset-x-4 mb-2 bg-white dark:bg-[#1c103d] border border-gray-200 dark:border-purple-500/30 rounded-2xl shadow-2xl p-3 space-y-1.5 z-20 animate-fade-in">
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-xs font-extrabold text-[#8c3ddd] dark:text-fuchsia-300">
                  {t.attachMenuTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setTemplatesOpen(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
              {promptTemplates[language].map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => handleSend(tpl)}
                  className="w-full text-start px-3 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-purple-500/20 transition"
                >
                  ✦ {tpl}
                </button>
              ))}
            </div>
          )}

          {/* Attached Image Preview */}
          {attachedImg && (
            <div className="mb-2.5 flex items-center gap-2 bg-purple-50 dark:bg-purple-500/15 p-2 rounded-xl w-fit">
              <img src={attachedImg} alt="Preview" className="w-10 h-10 rounded-lg object-cover" />
              <span className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-200">
                {t.imageAttached}
              </span>
              <button
                type="button"
                onClick={() => setAttachedImg(null)}
                className="p-1 text-gray-400 hover:text-red-500"
                aria-label="Remove image"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 mb-3">
            <button
              type="button"
              onClick={() => setTemplatesOpen((v) => !v)}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition shrink-0 ${
                templatesOpen
                  ? "bg-[#8c3ddd] text-white"
                  : "text-gray-500 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-500/20 hover:text-[#8c3ddd]"
              }`}
              aria-label={t.attachMenuTitle}
            >
              <PlusIcon className="w-5 h-5" />
            </button>

            <div className="flex-1 bg-[#f8f9fc] dark:bg-[#211347] border border-gray-200 dark:border-purple-500/30 rounded-full px-4 py-2 flex items-center gap-2">
              <input
                type="text"
                dir="auto"
                maxLength={4000}
                placeholder={t.askPlace}
                className="flex-1 bg-transparent outline-none text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/50 min-w-0"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
              />

              <button
                type="button"
                onClick={handleVoiceInput}
                className={`p-1.5 rounded-full transition ${
                  isListening
                    ? "bg-rose-500 text-white animate-pulse"
                    : "text-gray-400 dark:text-purple-300/75 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300"
                }`}
                aria-label="Voice input"
              >
                <MicIcon className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 rounded-full text-gray-400 dark:text-purple-300/75 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 transition"
                aria-label="Attach image"
              >
                <ImageIcon className="w-4 h-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImagePick}
              />
            </div>

            <button
              type="button"
              onClick={() => handleSend()}
              disabled={isLoading || !historyReady || !consented || (!inputValue.trim() && !attachedImg)}
              className="w-11 h-11 rounded-full bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic hover:opacity-95 transition disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center shrink-0"
              aria-label="Send"
            >
              <span className="block rtl:-scale-x-100 text-base">➤</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-hide">
            <span className="text-[11px] font-bold text-gray-400 dark:text-purple-300/60 uppercase shrink-0">
              {t.quick}
            </span>
            {t.footerReplies.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleSend(item)}
                className="px-3 py-1 bg-gray-100 dark:bg-[#23154b] rounded-lg text-xs font-bold text-gray-600 dark:text-purple-200 whitespace-nowrap hover:bg-purple-100 hover:text-[#8c3ddd] dark:hover:bg-purple-500/30 transition"
              >
                {item}
              </button>
            ))}
          </div>
        </footer>
      </div>

      {/* Latest Services Quick Picker Drawer */}
      {servicesDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
          onClick={() => setServicesDrawerOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[75dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-purple-500/20">
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                {t.latestServ}
              </h3>
              <button
                type="button"
                onClick={() => setServicesDrawerOpen(false)}
                className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-gray-100 dark:divide-purple-500/15 mt-2">
              {(!listings || listings.length === 0) && (
                <p className="py-6 text-center text-sm text-gray-500 dark:text-purple-200/75">
                  {listings ? t.aiNoListings : t.aiLoadingListings}
                </p>
              )}
              {(listings || []).map((listing) => {
                const title = listingTitle(listing, language);
                const price = listingPrice(listing, language);
                return (
                  <button
                    key={listing.id}
                    type="button"
                    onClick={() => {
                      setServicesDrawerOpen(false);
                      handleSend(
                        language === "ar"
                          ? `هل تنصحني بـ "${title}" (${price}) لمناسبتي؟`
                          : `Would you recommend "${title}" (${price}) for my event?`
                      );
                    }}
                    className="w-full text-start py-3 flex items-center gap-3 hover:bg-purple-50/60 dark:hover:bg-purple-500/15 rounded-xl px-2 transition"
                  >
                    <img
                      src={listing.coverImage || FALLBACK_IMG}
                      alt={title}
                      onError={handleImgError}
                      className="w-12 h-12 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{title}</p>
                      <p className="text-xs text-[#8c3ddd] dark:text-fuchsia-300 font-semibold">{price}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

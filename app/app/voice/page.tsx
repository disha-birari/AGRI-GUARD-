"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Mic, MicOff, Send, Volume2, User, Bot, Sparkles, Globe, VolumeX, ArrowRight, CalendarPlus } from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { db } from "@/lib/db";
import { PJS, MRP, shadow } from "@/lib/ds";
import { UI_LANG_TO_VOICE } from "@/lib/i18n";
import { StructuredAIResponse } from "@/components/StructuredAIResponse";
import { downloadIcsEvent, buildGoogleCalendarUrl } from "@/lib/calendar-export";
import { buildClarificationResponse } from "@/lib/agronomy-safety";
import type { ReActToolResult, SuggestedCalendarReminder } from "@/lib/agri-react-agent";

interface Msg { 
  role: "user" | "bot"; 
  text: string; 
  time: string; 
  source?: string;
  tokensSaved?: boolean;
  intent?: string;
  suggestedRoute?: string;
  actionLabel?: string;
  entities?: {
    crops?: string[];
    locations?: string[];
    chemicals?: string[];
    urgency?: string;
  };
  toolResults?: ReActToolResult[];
  calendarReminder?: SuggestedCalendarReminder;
}

const INDIAN_LANGUAGES = [
  { label: "मराठी (Marathi)", code: "mr-IN", name: "Marathi" },
  { label: "हिंदी (Hindi)", code: "hi-IN", name: "Hindi" },
  { label: "English (India)", code: "en-IN", name: "English" },
  { label: "தமிழ் (Tamil)", code: "ta-IN", name: "Tamil" },
  { label: "తెలుగు (Telugu)", code: "te-IN", name: "Telugu" },
  { label: "ಕನ್ನಡ (Kannada)", code: "kn-IN", name: "Kannada" },
  { label: "ગુજરાતી (Gujarati)", code: "gu-IN", name: "Gujarati" },
  { label: "বাংলা (Bengali)", code: "bn-IN", name: "Bengali" },
  { label: "ਪੰਜਾਬੀ (Punjabi)", code: "pa-IN", name: "Punjabi" },
];

const REGIONAL_QUICK_QUESTIONS: Record<string, string[]> = {
  Marathi: [
    "कांद्यावरील करप्यावर कोणती फवारणी करावी?",
    "टोमॅटोची पाने पिवळी पडत आहेत, काय उपाय आहे?",
    "आज कीटकनाशक फवारणीसाठी योग्य वेळ कोणती?",
    "सोयाबीन पिकातील मावा व तुडतुडे नियंत्रणासाठी काय करावे?",
    "कांदा साठवणुकीसाठी काय काळजी घ्यावी?",
  ],
  Hindi: [
    "टमाटर की पत्तियां पीली क्यों हो रही हैं?",
    "कीटनाशक छिड़काव के लिए आज सही समय क्या है?",
    "गेहूं में पीला रतुआ का इलाज कैसे करें?",
    "प्याज भंडारण के लिए क्या सावधानियां बरतें?",
    "फसल में दीमक की रोकथाम कैसे करें?",
  ],
  English: [
    "Tomato leaves turning yellow, what is the remedy?",
    "What is the best time to spray fungicide today?",
    "How to treat Late Blight on vegetables?",
    "Onion storage & shelf life preservation tips?",
    "How to control aphids and thrips organically?",
  ],
  Tamil: [
    "தக்காளி இலைகள் மஞ்சள் நிறமாக மாறுகிறது, என்ன தீர்வு?",
    "இன்று மருந்து தெளிக்க சிறந்த நேரம் எது?",
    "வெங்காய சேமிப்பு முறைகள் என்ன?",
  ],
  Telugu: [
    "టమోటా ఆకులు పసుపు రంగులోకి మారుతున్నాయి, ఏం చేయాలి?",
    "ఈరోజు పురుగుమందు పిచికారీ చేయడానికి సరైన సమయం ఏది?",
    "ఉల్లిపాయ నిల్వకు ఎలాంటి జాగ్రత్తలు తీసుకోవాలి?",
  ],
  Kannada: [
    "ಟೊಮೆಟೊ ಎಲೆಗಳು ಹಳದಿಯಾಗುತ್ತಿವೆ, ಏನು ಪರಿಹಾರ?",
    "ಇಂದು ಔಷಧ ಸಿಂಪಡಿಸಲು ಸೂಕ್ತ ಸಮಯ ಯಾವುದು?",
    "ಈರುಳ್ಳಿ ಸಂಗ್ರಹಣೆಗೆ ಯಾವ ಕ್ರಮಗಳನ್ನು ತೆಗೆದುಕೊಳ್ಳಬೇಕು?",
  ],
  Gujarati: [
    "ટામેટાના પાન પીળા પડી રહ્યા છે, શું ઉપાય છે?",
    "આજે દવા છાંટવા માટે યોગ્ય સમય કયો છે?",
    "ડુંગળીના સંગ્રહ માટે શું કાળજી રાખવી?",
  ],
  Bengali: [
    "টমেটো গাছের পাতা হলুদ হয়ে যাচ্ছে, প্রতিকার কী?",
    "আজ কীটনাশক স্প্রে করার সঠিক সময় কখন?",
    "পেঁয়াজ সংরক্ষণের জন্য কী ব্যবস্থা নেব?",
  ],
  Punjabi: [
    "ਟਮਾਟਰ ਦੇ ਪੱਤੇ ਪੀਲੇ ਪੈ ਰਹੇ ਹਨ, ਕੀ ਉਪਾਅ ਹੈ?",
    "ਅੱਜ ਦਵਾਈ ਦਾ ਛਿੜਕਾਅ ਕਰਨ ਦਾ ਸਹੀ ਸਮਾਂ ਕਿਹੜਾ ਹੈ?",
    "ਪਿਆਜ਼ ਦੀ ਸੰਭਾਲ ਲਈ ਕੀ ਸਾਵਧਾਨੀਆਂ ਵਰਤੀਆਂ ਜਾਣ?",
  ],
};

const LANGUAGE_GREETINGS: Record<string, string> = {
  Marathi: "नमस्कार शेतकरी मित्र! मी तुमचा 'Agri-Voice' कृषी सल्लागार आहे. तुम्ही मराठीत बोलून किंवा लिहून शेतीविषयक प्रश्न विचारू शकता.",
  Hindi: "नमस्ते किसान भाई! मैं आपका 'Agri-Voice' कृषि सलाहकार हूँ। आप हिंदी में बोलकर या लिखकर खेती से जुड़ा कोई भी प्रश्न पूछ सकते हैं।",
  English: "Hello! I am your Agri-Voice agronomy assistant. Speak or type any crop health, spray window, or mandi question in English.",
  Tamil: "வணக்கம்! நான் உங்கள் 'Agri-Voice' வேளாண் ஆலோசகர். தமிழில் பேசி அல்லது தட்டச்சு செய்து பயிர் மற்றும் சந்தை கேள்விகளைக் கேட்கலாம்.",
  Telugu: "నమస్కారం! నేను మీ 'Agri-Voice' వ్యవసాయ సలహాదారుని. తెలుగులో మాట్లాడి లేదా టైప్ చేసి పంట సమస్యలు మరియు మండి ధరలు అడగండి.",
  Kannada: "ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ 'Agri-Voice' ಕೃಷಿ ಸಲಹೆಗಾರ. ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ ಬೆಳೆ ಮತ್ತು ಮಂಡಿ ಮಾಹಿತಿ ಪಡೆಯಿರಿ.",
  Gujarati: "નમસ્તે ખેડૂત મિત્ર! હું તમારો 'Agri-Voice' કૃષિ સલાહકાર છું. તમે ગુજરાતીમાં બોલીને કે લખીને ખેતીના પ્રશ્નો પૂછી શકો છો.",
  Bengali: "নমস্কার! আমি আপনার 'Agri-Voice' কৃষি পরামর্শদাতা। বাংলায় বলে বা লিখে ফসল ও বাজার সংক্রান্ত যেকোনো প্রশ্ন জিজ্ঞাসা করুন।",
  Punjabi: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਤੁਹਾਡਾ 'Agri-Voice' ਖੇਤੀਬਾੜੀ ਸਲਾਹਕਾਰ ਹਾਂ। ਤੁਸੀਂ ਪੰਜਾਬੀ ਵਿੱਚ ਬੋਲ ਕੇ ਜਾਂ ਲਿਖ ਕੇ ਖੇਤੀਬਾੜੀ ਸਵਾਲ ਪੁੱਛ ਸਕਦੇ ਹੋ।",
};

function now() { 
  return new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }); 
}

export default function AgriVoicePage() {
  const router = useRouter();
  const { d, isDark, uiLang } = useTheme();
  const { user } = useAuth();
  
  const [selectedLang, setSelectedLang] = useState<string>(UI_LANG_TO_VOICE[uiLang] || "Marathi");

  useEffect(() => {
    if (UI_LANG_TO_VOICE[uiLang]) {
      setSelectedLang(UI_LANG_TO_VOICE[uiLang]);
    }
  }, [uiLang]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [micError, setMicError] = useState<string>("");

  const [msgs, setMsgs] = useState<Msg[]>([
    {
      role: "bot",
      text: LANGUAGE_GREETINGS[UI_LANG_TO_VOICE[uiLang] || "Marathi"] || LANGUAGE_GREETINGS.Marathi,
      time: now()
    }
  ]);

  const handleLanguageChange = (newLang: string) => {
    setSelectedLang(newLang);
    setMicError("");
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
    }
    setMsgs(prev => {
      if (prev.length === 1 && prev[0].role === "bot") {
        return [{ ...prev[0], text: LANGUAGE_GREETINGS[newLang] || LANGUAGE_GREETINGS.English, time: now() }];
      }
      return prev;
    });
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [msgs, thinking]);

  // Handle Speech Synthesis with best matching regional voice
  const speakText = (text: string, langName: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();

    const langObj = INDIAN_LANGUAGES.find(l => l.name === langName) || INDIAN_LANGUAGES[0];
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langObj.code;
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const shortCode = langObj.code.split("-")[0].toLowerCase();
    const matchedVoice =
      voices.find(v => v.lang.toLowerCase() === langObj.code.toLowerCase()) ||
      voices.find(v => v.lang.toLowerCase().startsWith(shortCode));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onend = () => setSpeakingIndex(null);
    utterance.onerror = () => setSpeakingIndex(null);

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingIndex(null);
    }
  };

  const toggleSpeak = (text: string, index: number) => {
    if (speakingIndex === index) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
    } else {
      setSpeakingIndex(index);
      speakText(text, selectedLang);
    }
  };

  const sendQuery = async (queryText: string) => {
    if (!queryText.trim() || thinking) return;

    const userMsg: Msg = { role: "user", text: queryText, time: now() };
    setMsgs(prev => [...prev, userMsg]);
    setInput("");
    setThinking(true);

    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: queryText,
          language: selectedLang,
          location: `${user?.village || "Nashik"}, ${user?.district || "Maharashtra"}`,
          cropContext: user?.crops?.join(", ") || "Tomato, Onion, Wheat"
        })
      });

      let replyText = "";
      let source = "local_icar_rag";
      let tokensSaved = true;
      let intent: string | undefined;
      let suggestedRoute: string | undefined;
      let actionLabel: string | undefined;
      let entities: Msg["entities"];
      let toolResults: ReActToolResult[] | undefined;
      let calendarReminder: SuggestedCalendarReminder | undefined;

      if (res.ok) {
        const json = await res.json();
        replyText = json.response;
        source = json.source || "local_icar_rag";
        tokensSaved = json.tokensSaved !== false;
        intent = json.intent;
        suggestedRoute = json.suggestedRoute;
        actionLabel = json.actionLabel;
        entities = json.entities;
        toolResults = json.toolResults;
        calendarReminder = json.calendarReminder;
      } else {
        throw new Error("Voice API response error");
      }

      const botMsg: Msg = { role: "bot", text: replyText, time: now(), source, tokensSaved, intent, suggestedRoute, actionLabel, entities, toolResults, calendarReminder };
      const nextIndex = msgs.length + 1;
      setMsgs(prev => [...prev, botMsg]);
      setSpeakingIndex(nextIndex);
      speakText(replyText, selectedLang);

      // Save to Supabase
      try {
        await db.createVoiceLog({
          user_id: user?.id || null,
          query: queryText,
          response: replyText,
          lang: selectedLang
        });
      } catch (e) {
        console.error("Failed to log voice consultation", e);
      }
    } catch (err) {
      console.warn("Agri-voice request failed; escalating safely", err);
      const fallback = buildClarificationResponse(queryText, selectedLang, ["service_unavailable", "crop", "diagnosis"]);
      const botMsg: Msg = {
        role: "bot",
        text: fallback,
        time: now(),
        source: "safety_gate_clarification",
        suggestedRoute: "/app/consultation",
        actionLabel: "Consult Agronomist Expert",
      };
      setMsgs(prev => [...prev, botMsg]);
    } finally {
      setThinking(false);
    }
  };

  // MediaRecorder + Whisper ASR fallback
  const startWhisperRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = e => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        setRecording(false);
        const blob = new Blob(chunks, { type: "audio/webm" });
        if (blob.size < 500) return;
        const form = new FormData();
        form.append("audio", blob, "voice.webm");
        form.append("language", selectedLang);
        try {
          const res = await fetch("/api/transcribe", { method: "POST", body: form });
          const json = await res.json();
          if (res.ok && json.text) {
            sendQuery(json.text);
          } else {
            setMicError(json.error || "Voice transcription unavailable. Please type your query below.");
          }
        } catch {
          setMicError("Could not transcribe recording. Please type your query below.");
        }
      };
      recorder.start();
      setRecording(true);
      setMicError("");
    } catch {
      setMicError("Microphone access was blocked or unavailable.");
    }
  };

  // Speech Recognition (Microphone) with Whisper ASR fallback
  const startRecording = () => {
    if (typeof window === "undefined") return;
    setMicError("");

    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      if (typeof navigator !== "undefined" && navigator.mediaDevices) {
        startWhisperRecording();
      } else {
        setMicError("Voice microphone input requires Chrome, Edge, Safari, or MediaRecorder support. You can type below.");
      }
      return;
    }

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;

    const langObj = INDIAN_LANGUAGES.find(l => l.name === selectedLang) || INDIAN_LANGUAGES[0];
    recognition.lang = langObj.code;
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setRecording(true);
      setMicError("");
    };
    recognition.onend = () => setRecording(false);
    recognition.onerror = (event: any) => {
      setRecording(false);
      const code = event?.error;
      if (code === "not-allowed" || code === "service-not-allowed") {
        setMicError("Microphone access was blocked. Please allow microphone permission in your browser.");
      } else if (code === "no-speech") {
        setMicError(`No speech detected in ${langObj.name}. Please speak clearly closer to the mic or type below.`);
      } else if (code === "audio-capture") {
        setMicError("No microphone was detected on this device.");
      } else if (code === "language-not-supported") {
        setMicError(`${langObj.name} voice recognition is not supported by this browser. Please type your query in ${langObj.name}.`);
      } else {
        setMicError("Voice recognition could not complete. Please try again or type your query.");
      }
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        sendQuery(transcript);
      }
    };

    try {
      recognition.start();
    } catch {
      setRecording(false);
      setMicError("Could not start microphone. Please try again.");
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const quickQuestions = REGIONAL_QUICK_QUESTIONS[selectedLang] || REGIONAL_QUICK_QUESTIONS.Marathi;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 120px)" }}>
      {/* Header */}
      <div style={{ marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "3px 10px", borderRadius: 999, background: "rgba(67,100,100,0.1)", border: "1px solid rgba(67,100,100,0.25)", marginBottom: 4 }}>
            <Sparkles size={12} color="#436464" />
            <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#436464", textTransform: "uppercase" }}>
              Multilingual Indian Agri-LLM
            </span>
          </div>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 24, color: d.text, margin: "0 0 2px" }}>
            🎙️ Agri-Voice — AI शेतकरी मित्र (Mother Tongue Assistant)
          </h1>
          <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
            Understands Marathi, Hindi, English, and all Indian languages (including Marathlish/Hinglish). Speak or type your problem!
          </p>
        </div>

        {/* Indian Language Selector */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: d.card, border: `1px solid ${d.border}`, padding: "6px 12px", borderRadius: 10, boxShadow: shadow(isDark, 1) }}>
          <Globe size={16} color="#0f766e" />
          <select 
            value={selectedLang} 
            onChange={e => handleLanguageChange(e.target.value)}
            aria-label="Select voice assistant language"
            style={{ border: "none", background: "transparent", color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer", outline: "none" }}
          >
            {INDIAN_LANGUAGES.map(l => (
              <option key={l.code} value={l.name} style={{ background: d.card, color: d.text }}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {micError && (
        <div style={{ marginBottom: 10, padding: "10px 14px", borderRadius: 9, background: "rgba(185,28,28,0.08)", border: "1px solid rgba(185,28,28,0.22)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.error, margin: 0 }}>{micError}</p>
          <button onClick={() => setMicError("")} style={{ background: "transparent", border: "none", cursor: "pointer", color: d.error, fontWeight: 700, fontSize: 12 }}>Dismiss</button>
        </div>
      )}

      {/* Quick Prompts Chips */}
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 10, marginBottom: 12 }}>
        {quickQuestions.map((q, i) => (
          <button 
            key={i} 
            onClick={() => sendQuery(q)}
            style={{ 
              whiteSpace: "nowrap", 
              padding: "6px 12px", 
              borderRadius: 999, 
              border: `1px solid ${d.border}`, 
              background: d.bgAlt, 
              color: d.textSub, 
              fontFamily: MRP, 
              fontSize: 12, 
              cursor: "pointer",
              flexShrink: 0
            }}
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Messages Window */}
      <div style={{ flex: 1, overflowY: "auto", background: d.card, border: `1px solid ${d.border}`, borderRadius: 16, padding: 18, marginBottom: 14, boxShadow: shadow(isDark, 1), display: "flex", flexDirection: "column", gap: 14 }}>
        {msgs.map((m, idx) => {
          const isUser = m.role === "user";
          return (
            <div key={idx} style={{ display: "flex", gap: 10, justifyContent: isUser ? "flex-end" : "flex-start", alignItems: "flex-start" }}>
              {!isUser && (
                <div style={{ width: 34, height: 34, borderRadius: "50%", background: "rgba(67,100,100,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Bot size={18} color="#436464" />
                </div>
              )}

              <div style={{ 
                maxWidth: "80%", 
                padding: "12px 16px", 
                borderRadius: isUser ? "14px 14px 4px 14px" : "14px 14px 14px 4px", 
                background: isUser ? d.primary : d.bgAlt, 
                color: isUser ? d.onPrimary : d.text,
                border: isUser ? "none" : `1px solid ${d.border}`,
                boxShadow: shadow(isDark, 1)
              }}>
                {isUser ? (
                  <p style={{ fontFamily: MRP, fontSize: 14, lineHeight: 1.55, margin: "0 0 6px" }}>
                    {m.text}
                  </p>
                ) : (
                  <div style={{ marginBottom: 6 }}>
                    <StructuredAIResponse content={m.text} />
                  </div>
                )}

                {!isUser && (m.entities || m.suggestedRoute) && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "8px 0 4px", alignItems: "center" }}>
                    {m.entities?.crops?.filter(c => c !== "General").map(c => (
                      <span key={c} style={{ fontFamily: MRP, fontWeight: 700, fontSize: 10, padding: "2px 7px", borderRadius: 999, background: "rgba(69,99,72,0.12)", color: "#456348" }}>
                        🌱 {c}
                      </span>
                    ))}
                    {m.entities?.locations?.map(loc => (
                      <span key={loc} style={{ fontFamily: MRP, fontWeight: 700, fontSize: 10, padding: "2px 7px", borderRadius: 999, background: "rgba(67,100,100,0.12)", color: "#436464" }}>
                        📍 {loc}
                      </span>
                    ))}
                    {m.entities?.chemicals?.map(chem => (
                      <span key={chem} style={{ fontFamily: MRP, fontWeight: 700, fontSize: 10, padding: "2px 7px", borderRadius: 999, background: "rgba(196,80,26,0.12)", color: "#c4501a" }}>
                        🧪 {chem}
                      </span>
                    ))}
                    {m.suggestedRoute && (
                      <button
                        type="button"
                        onClick={() => router.push(m.suggestedRoute!)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "4px 10px",
                          borderRadius: 999,
                          border: "1px solid rgba(196,80,26,0.35)",
                          background: "rgba(196,80,26,0.1)",
                          color: "#c4501a",
                          fontFamily: PJS,
                          fontWeight: 700,
                          fontSize: 11,
                          cursor: "pointer",
                        }}
                      >
                        {m.actionLabel || "Open Recommended Tool"} <ArrowRight size={11} />
                      </button>
                    )}
                  </div>
                )}

                {!isUser && m.toolResults && m.toolResults.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, margin: "6px 0 8px" }}>
                    {m.toolResults.map((tr, ti) => (
                      <div key={ti} style={{ padding: "8px 10px", borderRadius: 8, background: d.card, border: `1px solid ${d.border}`, fontSize: 12 }}>
                        <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 11.5, color: d.text, margin: "0 0 2px" }}>{tr.title}</p>
                        <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textSub, margin: 0 }}>{tr.summary}</p>
                      </div>
                    ))}
                  </div>
                )}

                {!isUser && m.calendarReminder && (() => {
                  const start = new Date();
                  start.setDate(start.getDate() + m.calendarReminder!.daysFromNow);
                  start.setHours(m.calendarReminder!.hourOfDay, 0, 0, 0);
                  const ev = { title: m.calendarReminder!.title, description: m.calendarReminder!.description, startDate: start };
                  return (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
                      <button
                        type="button"
                        onClick={() => downloadIcsEvent(ev, "agriguard-reminder.ics")}
                        style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 7, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 11, cursor: "pointer" }}
                      >
                        <CalendarPlus size={12} /> Download .ics Reminder
                      </button>
                      <a
                        href={buildGoogleCalendarUrl(ev)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 7, border: `1px solid ${d.border}`, background: d.card, color: d.primary, fontFamily: PJS, fontWeight: 700, fontSize: 11, textDecoration: "none" }}
                      >
                        Google Calendar
                      </a>
                    </div>
                  );
                })()}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontFamily: MRP, fontSize: 10, color: isUser ? "rgba(255,255,255,0.7)" : d.textMuted }}>
                      {m.time}
                    </span>
                    {!isUser && (
                      <span style={{ 
                        fontFamily: MRP, 
                        fontWeight: 700, 
                        fontSize: 9, 
                        color: m.source?.includes("local") ? "#456348" : "#436464", 
                        background: m.source?.includes("local") ? "rgba(69,99,72,0.12)" : "rgba(67,100,100,0.12)",
                        padding: "1px 6px",
                        borderRadius: 4
                      }}>
                        {m.source?.includes("local") ? "⚡ ICAR RAG (Saved API Limit)" : "🌐 Augmented AI"}
                      </span>
                    )}
                  </div>

                  {!isUser && (
                    <button 
                      onClick={() => toggleSpeak(m.text, idx)}
                      style={{ background: "transparent", border: "none", cursor: "pointer", color: speakingIndex === idx ? "#456348" : d.textMuted, display: "flex", alignItems: "center", gap: 4, padding: 0 }}
                      title="Speak / Stop"
                    >
                      {speakingIndex === idx ? <VolumeX size={14} color="#ba1a1a" /> : <Volume2 size={14} color="#436464" />}
                      <span style={{ fontSize: 11, fontFamily: MRP, fontWeight: 700 }}>
                        {speakingIndex === idx ? "थांबवा" : "ऐका (Audio)"}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {isUser && (
                <div style={{ width: 34, height: 34, borderRadius: "50%", background: "#c4501a", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <User size={16} color="#fff" />
                </div>
              )}
            </div>
          );
        })}

        {thinking && (
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div style={{ width: 34, height: 34, borderRadius: "50%", background: "rgba(67,100,100,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Bot size={18} color="#436464" />
            </div>
            <div style={{ padding: "10px 16px", borderRadius: 14, background: d.bgAlt, color: d.textMuted, fontFamily: MRP, fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
              <Sparkles size={14} color="#436464" />
              <span>कृषी सल्लागार विचार करत आहे... (Analyzing in {selectedLang})</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button 
          onClick={recording ? stopRecording : startRecording}
          style={{ 
            width: 48, 
            height: 48, 
            borderRadius: "50%", 
            background: recording ? "#ba1a1a" : "#436464", 
            color: "#fff", 
            border: "none", 
            cursor: "pointer", 
            display: "flex", 
            alignItems: "center", 
            justifyContent: "center", 
            flexShrink: 0,
            boxShadow: recording ? "0 0 15px rgba(186,26,26,0.6)" : "0 4px 12px rgba(67,100,100,0.3)"
          }}
          title={recording ? "Stop Recording" : "Speak in your Mother Tongue"}
        >
          {recording ? <MicOff size={20} /> : <Mic size={20} />}
        </button>

        <input 
          type="text" 
          value={input} 
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") sendQuery(input); }}
          placeholder={selectedLang === "Marathi" ? "तुमचा प्रश्न येथे लिहा किंवा बोला (उदा. कांद्यावरील करपा कसा रोखावा?)..." : "Ask your farming question in any Indian language..."}
          style={{ 
            flex: 1, 
            padding: "13px 18px", 
            borderRadius: 999, 
            border: `1.5px solid ${d.border}`, 
            background: d.card, 
            color: d.text, 
            fontFamily: MRP, 
            fontSize: 14, 
            outline: "none" 
          }}
        />

        <button 
          onClick={() => sendQuery(input)}
          disabled={!input.trim() || thinking}
          style={{ 
            width: 48, 
            height: 48, 
            borderRadius: "50%", 
            background: input.trim() ? "#c4501a" : d.border, 
            color: "#fff", 
            border: "none", 
            cursor: input.trim() ? "pointer" : "default", 
            display: "flex", 
            alignItems: "center", 
            justifyContent: "center", 
            flexShrink: 0 
          }}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}

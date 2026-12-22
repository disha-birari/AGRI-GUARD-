"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Send, Phone, ShieldCheck, Sparkles,
  Sprout, Paperclip
} from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";

export default function ConsultationPage() {
  const { d, isDark } = useTheme();
  const { user } = useAuth();
  
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  
  // New Consult Form Context
  const [crop, setCrop] = useState("Tomato");
  const [disease, setDisease] = useState("Late Blight");
  
  const scrollRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom helper
  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  const farmerId = user?.id || "guest";

  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/chat?farmerId=${encodeURIComponent(farmerId)}`);
      if (res.ok) {
        const json = await res.json();
        setMessages(json.messages || []);
      }
    } catch (err) {
      console.error("Failed to fetch chat messages", err);
    } finally {
      setLoading(false);
    }
  }, [farmerId]);

  // Poll chat messages every 2 seconds
  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 2000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    const messageText = text;
    setText("");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          farmerId: user?.id || "guest",
          sender: "farmer",
          senderName: user?.name || "Farmer",
          text: messageText,
          crop: crop,
          disease: disease
        })
      });
      
      if (res.ok) {
        await fetchMessages();
      }
    } catch (err) {
      console.error("Send error", err);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 120px)" }}>
      {/* Header Banner */}
      <div style={{ marginBottom: 16, flexShrink: 0 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 999, background: "rgba(196,80,26,0.08)", border: "1px solid rgba(196,80,26,0.2)", marginBottom: 6 }}>
          <Sparkles size={12} color="#c4501a" />
          <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#c4501a", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Real-Time Collaboration Portal
          </span>
        </div>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 24, color: d.text, margin: 0 }}>
          Expert Consult — Certified Agronomist
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "2px 0 0" }}>
          Live messaging & voice ledger consultation with certified agriculture pathologists.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4 flex-1 min-h-0">
        
        {/* Left Panel: Active Crop Case Info */}
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 14, boxShadow: shadow(isDark, 1), overflowY: "auto" }}>
          <div>
            <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 10px" }}>
              Active Consultation Case
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 12, borderRadius: 10, background: d.bgAlt, border: `1.5px solid ${d.border}` }}>
              <div style={{ width: 34, height: 34, borderRadius: "50%", background: "rgba(196,80,26,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Sprout size={16} color="#c4501a" />
              </div>
              <div>
                <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 14, color: d.text, margin: 0 }}>Case Reference</p>
                <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>Host: {crop}</p>
              </div>
            </div>
          </div>

          <div>
            <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.textSub }}>Select Case Crop</label>
            <select value={crop} onChange={e => setCrop(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4 }}>
              <option>Tomato</option>
              <option>Onion</option>
              <option>Wheat</option>
              <option>Chilli</option>
            </select>
          </div>

          <div>
            <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.textSub }}>Suspected Disease</label>
            <select value={disease} onChange={e => setDisease(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4 }}>
              <option>Late Blight</option>
              <option>Early Blight</option>
              <option>Powdery Mildew</option>
              <option>Yellow Rust</option>
              <option>Healthy / Nutrients</option>
            </select>
          </div>

          <div style={{ marginTop: "auto", padding: 12, borderRadius: 10, background: "rgba(67,100,100,0.06)", border: "1px dashed rgba(67,100,100,0.3)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
              <ShieldCheck size={14} color="#436464" />
              <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 12, color: "#436464", margin: 0 }}> Krishi-Verified</p>
            </div>
            <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0, lineHeight: 1.4 }}>
              Chat is audited under KVK guidelines. Answers comply with Central Insecticide Board directives.
            </p>
          </div>
        </div>

        {/* Right Panel: Chat Messenger */}
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 16, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: shadow(isDark, 1) }}>
          
          {/* Chat Header */}
          <div style={{ padding: "14px 20px", borderBottom: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", background: d.bgAlt }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ position: "relative" }}>
                <div style={{ width: 38, height: 38, borderRadius: "50%", background: "#436464", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: PJS, fontWeight: 800, fontSize: 13, color: "#fff" }}>
                  AG
                </div>
                <div style={{ position: "absolute", bottom: 0, right: 0, width: 9, height: 9, borderRadius: "50%", background: "#456348", border: `2px solid ${d.card}` }} />
              </div>
              <div>
                <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 14, color: d.text, margin: 0 }}>
                  {messages.find(m => m.sender === "expert")?.senderName || "Agronomist Desk"}
                </p>
                <p style={{ fontFamily: MRP, fontSize: 11, color: "#456348", fontWeight: 700, margin: 0 }}>
                  ● Live Consultation Queue
                </p>
              </div>
            </div>
            <button 
              onClick={() => window.open("tel:18001801551")} 
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 8, background: "rgba(69,99,72,0.1)", border: "1px solid rgba(69,99,72,0.25)", color: "#456348", fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}
            >
              <Phone size={13} />Call Kisan Helpline (1800-180-1551)
            </button>
          </div>

          {/* Messages Feed */}
          <div 
            ref={scrollRef}
            style={{ flex: 1, padding: "20px 20px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 14, background: isDark ? "rgba(0,0,0,0.12)" : "rgba(255,248,245,0.4)" }}
          >
            {loading ? (
              <div style={{ display: "flex", justifyContent: "center", padding: 40, fontFamily: MRP, color: d.textMuted }}>
                Loading consultation logs...
              </div>
            ) : messages.length === 0 ? (
              <div style={{ display: "flex", justifyContent: "center", padding: 40, fontFamily: MRP, color: d.textMuted, textAlign: "center" }}>
                No messages in your consultation thread yet. Send your crop question below to connect with an agronomist.
              </div>
            ) : (
              messages.map((m) => {
                const isFarmer = m.sender === "farmer";
                return (
                  <div 
                    key={m.id} 
                    style={{ 
                      alignSelf: isFarmer ? "flex-end" : "flex-start",
                      maxWidth: "75%",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: isFarmer ? "flex-end" : "flex-start"
                    }}
                  >
                    {/* Bubble */}
                    <div style={{ 
                      background: isFarmer ? "#c4501a" : d.bgAlt, 
                      color: isFarmer ? "#fff" : d.text, 
                      border: isFarmer ? "none" : `1px solid ${d.border}`,
                      padding: "10px 14px", 
                      borderRadius: isFarmer ? "14px 14px 2px 14px" : "14px 14px 14px 2px",
                      boxShadow: shadow(isDark, 1)
                    }}>
                      {/* Attached Crop Context badge (if present) */}
                      {m.crop && (
                        <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "3px 6px", borderRadius: 4, background: isFarmer ? "rgba(255,255,255,0.18)" : "rgba(196,80,26,0.1)", color: isFarmer ? "#fff" : "#c4501a", fontFamily: MRP, fontWeight: 800, fontSize: 9, marginBottom: 6, width: "fit-content" }}>
                          <Sprout size={9} /> Host: {m.crop} ({m.disease})
                        </div>
                      )}
                      <p style={{ fontFamily: MRP, fontSize: 13, margin: 0, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
                        {m.text}
                      </p>
                    </div>
                    {/* Timestamp */}
                    <span style={{ fontFamily: MRP, fontSize: 10, color: d.textMuted, marginTop: 4, padding: "0 4px" }}>
                      {m.senderName} · {m.timestamp}
                    </span>
                  </div>
                );
              })
            )}

          </div>

          {/* Chat Send Form */}
          <form 
            onSubmit={handleSendMessage}
            style={{ padding: 14, borderTop: `1px solid ${d.border}`, display: "flex", gap: 10, alignItems: "center", background: d.bgAlt }}
          >
            <button
              type="button"
              title="Attach active crop & disease scan context"
              onClick={() => setText(prev => prev ? prev : `Attached Scan: ${crop} — ${disease}. Please advise on dosage and spray window.`)}
              style={{ background: "transparent", border: "none", cursor: "pointer", color: d.textMuted, padding: 4 }}
            >
              <Paperclip size={18} />
            </button>
            
            <input 
              type="text"
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Ask Dr. Priya about crop symptoms, dosage instructions..."
              style={{ 
                flex: 1, 
                padding: "10px 14px", 
                borderRadius: 10, 
                border: `1.5px solid ${d.border}`, 
                background: d.card, 
                color: d.text, 
                fontFamily: MRP, 
                fontSize: 13, 
                outline: "none" 
              }}
              onFocus={e => e.currentTarget.style.borderColor = "#c4501a"}
              onBlur={e => e.currentTarget.style.borderColor = d.border}
            />

            <button 
              type="submit"
              disabled={!text.trim()}
              style={{ 
                padding: "10px 18px", 
                borderRadius: 10, 
                background: text.trim() ? "#c4501a" : d.border, 
                color: "#fff", 
                border: "none", 
                fontFamily: PJS, 
                fontWeight: 800, 
                fontSize: 13, 
                cursor: text.trim() ? "pointer" : "not-allowed",
                display: "flex",
                alignItems: "center",
                gap: 6
              }}
            >
              Send <Send size={13} />
            </button>
          </form>

        </div>

      </div>
    </div>
  );
}

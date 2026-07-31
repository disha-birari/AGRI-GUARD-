"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Leaf, ArrowRight, Check, Sprout, Microscope, ShoppingBag, CheckCircle2, Store } from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { supabase } from "@/lib/supabase";
import { db } from "@/lib/db";
import { PJS, MRP, shadow } from "@/lib/ds";
import { toast } from "sonner";

const CROPS = ["Tomato", "Onion", "Wheat", "Rice", "Chilli", "Cotton", "Sugarcane", "Potato", "Maize", "Soybean", "Groundnut", "Mango"];
const STATES = ["Maharashtra", "Gujarat", "Punjab", "Uttar Pradesh", "Tamil Nadu", "Telangana", "Karnataka", "Andhra Pradesh", "Madhya Pradesh", "Rajasthan", "Bihar", "West Bengal"];

export default function Signup() {
  const router = useRouter();
  const { login } = useAuth();
  const { isDark, d } = useTheme();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState<"farmer" | "buyer" | "seller" | "expert">("farmer");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", state: "Maharashtra", district: "", village: "", farmSize: "", buyerType: "Wholesaler", crops: [] as string[] });
  const [loading, setLoading] = useState(false);

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  const set = (k: string, v: string | string[]) => setForm(f => ({ ...f, [k]: v }));
  const toggleCrop = (c: string) => set("crops", form.crops.includes(c) ? form.crops.filter(x => x !== c) : [...form.crops, c]);

  const inp = (label: string, key: string, placeholder: string, type = "text") => (
    <div>
      <label style={{ fontFamily: MRP, fontWeight: 600, fontSize: 12.5, color: d.textSub, display: "block", marginBottom: 6 }}>{label}</label>
      <input
        type={type}
        value={(form as any)[key]}
        onChange={e => set(key, e.target.value)}
        placeholder={placeholder}
        style={{
          width: "100%", padding: "11px 14px", borderRadius: 8, border: `1px solid ${d.border}`,
          background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 14, outline: "none", boxSizing: "border-box",
        }}
        onFocus={e => (e.target.style.borderColor = primaryBtn)}
        onBlur={e => (e.target.style.borderColor = d.border)}
      />
    </div>
  );

  const handleSubmit = async () => {
    setLoading(true);

    if (supabase) {
      try {
        const { data: authData, error: authErr } = await supabase.auth.signUp({
          email: form.email,
          password: form.password,
          options: {
            data: {
              name: form.name,
              role,
              buyer_type: role === "buyer" ? form.buyerType : null,
              avatar: form.name.slice(0, 2).toUpperCase(),
              language: "en",
            },
          },
        });

        if (authErr) throw authErr;

        if (authData?.user) {
          const { error: profileErr } = await supabase
            .from("profiles")
            .update({
              phone: form.phone || null,
              state: form.state,
              district: form.district || null,
              village: form.village || null,
              farm_size: form.farmSize || null,
              buyer_type: role === "buyer" ? form.buyerType : null,
              crops: form.crops,
            })
            .eq("id", authData.user.id);

          if (profileErr) throw profileErr;

          login({
            id: authData.user.id,
            name: form.name,
            email: form.email,
            role,
            avatar: form.name.slice(0, 2).toUpperCase(),
            language: "en",
            phone: form.phone,
            state: form.state,
            district: form.district,
            village: form.village,
            farmSize: form.farmSize,
            buyerType: role === "buyer" ? (form.buyerType as any) : undefined,
            crops: form.crops,
          });

          router.push(role === "expert" ? "/expert/dashboard" : role === "buyer" ? "/buyer/dashboard" : role === "seller" ? "/seller/dashboard" : "/app/dashboard");
        }
      } catch (err: any) {
        toast.error(err.message || "Failed to create account. Verify details.");
        setLoading(false);
      }
    } else {
      setTimeout(() => {
        const uid = `u-${Date.now()}`;
        const newUser = {
          id: uid,
          name: form.name || "New User",
          email: form.email,
          role,
          avatar: (form.name || "NU").slice(0, 2).toUpperCase(),
          language: "en",
          phone: form.phone,
          state: form.state,
          district: form.district,
          village: form.village,
          farmSize: form.farmSize,
          buyerType: role === "buyer" ? (form.buyerType as any) : undefined,
          crops: form.crops,
        };
        try {
          const raw = window.localStorage.getItem("agriguard_local_credentials");
          const creds = raw ? JSON.parse(raw) : [];
          creds.push({ ...newUser, password: form.password });
          window.localStorage.setItem("agriguard_local_credentials", JSON.stringify(creds));
        } catch {
          // Ignore storage error
        }
        db.registerLocalUser({
          id: uid,
          name: newUser.name,
          email: newUser.email,
          role,
          state: form.state,
          joined: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        });
        login(newUser);
        router.push(role === "expert" ? "/expert/dashboard" : role === "buyer" ? "/buyer/dashboard" : role === "seller" ? "/seller/dashboard" : "/app/dashboard");
      }, 450);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2" style={{ background: d.bg }}>
      {/* Left Brand Panel */}
      <div
        className="hidden lg:flex flex-col justify-between p-12"
        style={{
          background: "#0f1a14",
          color: "#f3f5f3",
          borderRight: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <button
          onClick={() => router.push("/")}
          style={{ display: "inline-flex", alignItems: "center", gap: 10, background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
        >
          <div style={{ width: 34, height: 34, borderRadius: 8, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Leaf size={17} color="#fff" />
          </div>
          <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 19, color: "#f3f5f3", letterSpacing: "-0.02em" }}>AgriGuard</span>
        </button>

        <div style={{ maxWidth: 440 }}>
          <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: "#34d399", letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 14px" }}>
            3-Step Onboarding
          </p>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 36, lineHeight: 1.12, letterSpacing: "-0.025em", color: "#ffffff", margin: "0 0 18px" }}>
            Your dedicated agronomic ledger, ready in 60 seconds.
          </h1>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[
              "Private per-user scan history, drip logs & price alerts",
              "Tailored crop-stage advice based on your district & crops",
              "Direct access to certified agronomists when AI flags low confidence",
            ].map((item) => (
              <div key={item} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <CheckCircle2 size={16} color="#34d399" style={{ flexShrink: 0 }} />
                <span style={{ fontFamily: MRP, fontSize: 13.5, color: "#d4ddd7" }}>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <p style={{ fontFamily: MRP, fontSize: 12.5, color: "#6f7d73", margin: 0 }}>
          © {new Date().getFullYear()} AgriGuard · Free for Indian Farmers
        </p>
      </div>

      {/* Right Form Panel */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 20px" }}>
        <div style={{ width: "100%", maxWidth: 480 }}>
          <div className="lg:hidden" style={{ marginBottom: 20 }}>
            <button onClick={() => router.push("/")} style={{ display: "inline-flex", alignItems: "center", gap: 9, background: "transparent", border: "none", cursor: "pointer", padding: 0 }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}><Leaf size={16} color="#fff" /></div>
              <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text }}>AgriGuard</span>
            </button>
          </div>

          {/* Step Indicator */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.textMuted }}>
              Step {step} of 3
            </span>
            <span style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted }}>
              {step === 1 ? "Account Role" : step === 2 ? "Personal Details" : role === "farmer" ? "Farm Profile" : role === "buyer" ? "Delivery Location" : role === "seller" ? "Store Location" : "Expertise"}
            </span>
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 22 }}>
            {[1, 2, 3].map(n => (
              <div key={n} style={{ flex: 1, height: 3, borderRadius: 999, background: n <= step ? primaryBtn : d.border, transition: "background 0.25s" }} />
            ))}
          </div>

          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 28, boxShadow: shadow(isDark, 2) }}>
            {step === 1 && (
              <div>
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 21, color: d.text, margin: "0 0 6px" }}>Choose your workspace role</h2>
                <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: "0 0 22px" }}>Select how you will use AgriGuard.</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
                  {([
                    { r: "farmer" as const, label: "Farmer", desc: "Crop diagnosis, voice advisor, drip ledger, and mandi tools", icon: Sprout },
                    { r: "buyer" as const, label: "Direct Buyer / Society", desc: "Pre-order fresh farm harvest batches directly from growers", icon: ShoppingBag },
                    { r: "seller" as const, label: "Agri-Input Seller", desc: "List seeds, fertilisers, equipment and verified crop-protection inputs", icon: Store },
                    { r: "expert" as const, label: "Agronomist / Expert", desc: "Verify AI diagnoses and consult live with farmers", icon: Microscope },
                  ]).map((opt) => {
                    const active = role === opt.r;
                    return (
                      <button
                        key={opt.r}
                        type="button"
                        onClick={() => setRole(opt.r)}
                        style={{
                          width: "100%", padding: "16px", borderRadius: 10,
                          border: `1.5px solid ${active ? primaryBtn : d.border}`,
                          background: active ? `${primaryBtn}10` : d.bgAlt,
                          cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 14,
                        }}
                      >
                        <div style={{ width: 38, height: 38, borderRadius: 9, background: active ? primaryBtn : d.card, border: `1px solid ${d.border}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <opt.icon size={18} color={active ? primaryText : d.textSub} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 14.5, color: d.text, margin: "0 0 2px" }}>{opt.label}</p>
                          <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textMuted, margin: 0 }}>{opt.desc}</p>
                        </div>
                        {active && (
                          <div style={{ width: 20, height: 20, borderRadius: "50%", background: primaryBtn, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <Check size={12} color={primaryText} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
                <button onClick={() => setStep(2)} style={{ width: "100%", padding: 12, borderRadius: 8, background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 14.5, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                  Continue <ArrowRight size={15} />
                </button>
              </div>
            )}

            {step === 2 && (
              <div>
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 21, color: d.text, margin: "0 0 20px" }}>Your details</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 22 }}>
                  {inp("Full Name", "name", "Ramesh Kumar")}
                  {inp("Email", "email", "ramesh@farm.in", "email")}
                  {inp("Phone (optional)", "phone", "+91 98765 43210", "tel")}
                  {inp("Password", "password", "Minimum 6 characters", "password")}
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={() => setStep(1)} style={{ flex: 1, padding: 12, borderRadius: 8, background: "transparent", color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 14, border: `1px solid ${d.border}`, cursor: "pointer" }}>Back</button>
                  <button onClick={() => setStep(3)} disabled={!form.name || !form.email || !form.password} style={{ flex: 2, padding: 12, borderRadius: 8, background: !form.name || !form.email || !form.password ? d.bgMuted : primaryBtn, color: !form.name || !form.email || !form.password ? d.textMuted : primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 14, border: "none", cursor: !form.name || !form.email || !form.password ? "not-allowed" : "pointer" }}>Continue</button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 21, color: d.text, margin: "0 0 20px" }}>
                  {role === "farmer" ? "Your farm profile" : role === "buyer" ? "Your delivery location" : role === "seller" ? "Your store profile" : "Your agronomy expertise"}
                </h2>
                {role === "buyer" ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 22 }}>
                    <div>
                      <label style={{ fontFamily: MRP, fontWeight: 600, fontSize: 12.5, color: d.textSub, display: "block", marginBottom: 6 }}>Buyer Category</label>
                      <select value={form.buyerType} onChange={e => set("buyerType", e.target.value)} style={{ width: "100%", padding: "11px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 14, outline: "none", boxSizing: "border-box" }}>
                        {["Wholesaler", "Retailer", "Restaurant", "Exporter", "Dealer", "Society"].map(bt => <option key={bt}>{bt}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontFamily: MRP, fontWeight: 600, fontSize: 12.5, color: d.textSub, display: "block", marginBottom: 6 }}>State</label>
                      <select value={form.state} onChange={e => set("state", e.target.value)} style={{ width: "100%", padding: "11px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 14, outline: "none", boxSizing: "border-box" }}>
                        {STATES.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    {inp("City / District", "district", "e.g. Pune")}
                    {inp("Society / Locality (optional)", "village", "e.g. Kothrud")}
                  </div>
                ) : role === "farmer" ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 22 }}>
                    <div>
                      <label style={{ fontFamily: MRP, fontWeight: 600, fontSize: 12.5, color: d.textSub, display: "block", marginBottom: 6 }}>State</label>
                      <select value={form.state} onChange={e => set("state", e.target.value)} style={{ width: "100%", padding: "11px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 14, outline: "none", boxSizing: "border-box" }}>
                        {STATES.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      {inp("District", "district", "e.g. Nashik")}
                      {inp("Farm Size (acres)", "farmSize", "e.g. 5")}
                    </div>
                    {inp("Village (optional)", "village", "e.g. Igatpuri")}
                    <div>
                      <label style={{ fontFamily: MRP, fontWeight: 600, fontSize: 12.5, color: d.textSub, display: "block", marginBottom: 8 }}>Main Crops</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                        {CROPS.map(c => {
                          const sel = form.crops.includes(c);
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => toggleCrop(c)}
                              style={{
                                padding: "5px 12px", borderRadius: 7,
                                border: `1px solid ${sel ? primaryBtn : d.border}`,
                                background: sel ? `${primaryBtn}16` : d.bgAlt,
                                color: sel ? primaryBtn : d.textSub,
                                fontFamily: MRP, fontWeight: 600, fontSize: 12, cursor: "pointer",
                              }}
                            >
                              {c}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 22 }}>
                    {inp("Specialization", "district", "e.g. Plant Pathology")}
                    {inp("Years of Experience", "farmSize", "e.g. 8")}
                    {inp("Organization (optional)", "village", "e.g. ICAR, Nashik")}
                  </div>
                )}
                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={() => setStep(2)} style={{ flex: 1, padding: 12, borderRadius: 8, background: "transparent", color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 14, border: `1px solid ${d.border}`, cursor: "pointer" }}>Back</button>
                  <button onClick={handleSubmit} disabled={loading} style={{ flex: 2, padding: 12, borderRadius: 8, background: loading ? d.bgMuted : primaryBtn, color: loading ? d.textMuted : primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 14, border: "none", cursor: loading ? "not-allowed" : "pointer" }}>
                    {loading ? "Creating account…" : "Create Account"}
                  </button>
                </div>
              </div>
            )}
          </div>

          <p style={{ textAlign: "center", fontFamily: MRP, fontSize: 13, color: d.textMuted, marginTop: 18 }}>
            Already have an account?{" "}
            <button onClick={() => router.push("/login")} style={{ background: "transparent", border: "none", cursor: "pointer", color: primaryBtn, fontFamily: PJS, fontWeight: 700, fontSize: 13 }}>
              Sign in
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

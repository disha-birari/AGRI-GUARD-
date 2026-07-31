"use client";

import { useState } from "react";
import type { ReactNode, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Leaf, Eye, EyeOff, ArrowRight, Sprout, ShoppingBag, Microscope, ShieldCheck, CheckCircle2, Store } from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { DEMO_USERS } from "@/lib/data";
import { db } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import { PJS, MRP, shadow } from "@/lib/ds";

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const { isDark, d } = useTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    if (!email || !password) { setError("Please fill in all fields."); return; }
    setLoading(true);

    if (supabase) {
      try {
        const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (authErr) throw authErr;

        if (authData?.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", authData.user.id)
            .maybeSingle();

          const role = (profile?.role || authData.user.user_metadata?.role || "farmer") as "farmer" | "buyer" | "seller" | "expert" | "admin";
          const name = profile?.name || authData.user.user_metadata?.name || "Farmer";
          login({
            id: authData.user.id,
            name,
            email: profile?.email || authData.user.email || email,
            role,
            buyerType: profile?.buyer_type || authData.user.user_metadata?.buyer_type || undefined,
            avatar: profile?.avatar || name.slice(0, 2).toUpperCase(),
            language: profile?.language || "en",
            phone: profile?.phone || undefined,
            state: profile?.state || undefined,
            district: profile?.district || undefined,
            village: profile?.village || undefined,
            farmSize: profile?.farm_size || undefined,
            crops: profile?.crops || undefined,
          });

          const dest = role === "expert" ? "/expert/dashboard" : role === "admin" ? "/admin/dashboard" : role === "buyer" ? "/buyer/dashboard" : role === "seller" ? "/seller/dashboard" : "/app/dashboard";
          router.push(dest);
        }
      } catch (err: any) {
        setError(err.message || "Failed to sign in. Verify your email or password.");
        setLoading(false);
      }
    } else {
      setTimeout(() => {
        let matched: any = null;
        try {
          const raw = window.localStorage.getItem("agriguard_local_credentials");
          const creds = raw ? JSON.parse(raw) : [];
          matched = creds.find(
            (c: any) => c.email?.toLowerCase() === email.toLowerCase() && c.password === password
          );
        } catch {
          // Ignore storage error
        }

        if (!matched) {
          const demoMatch = Object.values(DEMO_USERS).find(
            u => u.email.toLowerCase() === email.toLowerCase() && password === "demo123"
          );
          if (demoMatch) matched = demoMatch;
        }

        if (matched) {
          const { password: _pw, ...userProfile } = matched;
          login(userProfile);
          const dest = userProfile.role === "expert" ? "/expert/dashboard" : userProfile.role === "admin" ? "/admin/dashboard" : userProfile.role === "buyer" ? "/buyer/dashboard" : userProfile.role === "seller" ? "/seller/dashboard" : "/app/dashboard";
          router.push(dest);
        } else {
          setError("Invalid credentials. Sign up for a new account or try a demo account below.");
          setLoading(false);
        }
      }, 450);
    }
  };

  const handleGoogleLogin = async () => {
    if (!supabase) {
      alert("Supabase is not configured. Google Sign-In requires active environment keys.");
      return;
    }
    setLoading(true);
    try {
      const { error: oAuthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/app/dashboard` },
      });
      if (oAuthErr) throw oAuthErr;
    } catch (err: any) {
      setError(err.message || "Failed to initialize Google Sign-In");
      setLoading(false);
    }
  };

  const demoLogin = (role: "farmer" | "expert" | "admin" | "buyer" | "seller") => {
    setLoading(true);
    setTimeout(() => {
      const demo = DEMO_USERS[role];
      db.registerLocalUser({
        id: demo.id,
        name: demo.name,
        email: demo.email,
        role: demo.role,
        state: demo.state || "Maharashtra",
        joined: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      });
      login(demo);
      const dest = role === "expert" ? "/expert/dashboard" : role === "admin" ? "/admin/dashboard" : role === "buyer" ? "/buyer/dashboard" : role === "seller" ? "/seller/dashboard" : "/app/dashboard";
      router.push(dest);
    }, 350);
  };

  const inp = (val: string, onChange: (v: string) => void, placeholder: string, type = "text", extra?: ReactNode) => (
    <div style={{ position: "relative" }}>
      <input
        type={type}
        value={val}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: "100%", padding: "11px 14px", paddingRight: extra ? 42 : 14,
          borderRadius: 8, border: `1px solid ${d.border}`,
          background: d.bgAlt, color: d.text,
          fontFamily: MRP, fontSize: 14, outline: "none", boxSizing: "border-box",
          transition: "border-color 0.15s",
        }}
        onFocus={e => (e.target.style.borderColor = primaryBtn)}
        onBlur={e => (e.target.style.borderColor = d.border)}
      />
      {extra && <div style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)" }}>{extra}</div>}
    </div>
  );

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
        <div>
          <button
            onClick={() => router.push("/")}
            style={{ display: "inline-flex", alignItems: "center", gap: 10, background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
          >
            <div style={{ width: 34, height: 34, borderRadius: 8, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Leaf size={17} color="#fff" />
            </div>
            <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 19, color: "#f3f5f3", letterSpacing: "-0.02em" }}>AgriGuard</span>
          </button>
        </div>

        <div style={{ maxWidth: 440 }}>
          <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11.5, color: "#34d399", letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 14px" }}>
            Precision Agronomy Platform
          </p>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 36, lineHeight: 1.12, letterSpacing: "-0.025em", color: "#ffffff", margin: "0 0 18px" }}>
            Every field insight, market signal, and spray window in one workspace.
          </h1>
          <p style={{ fontFamily: MRP, fontSize: 15, lineHeight: 1.65, color: "#9ca89f", margin: "0 0 28px" }}>
            Isolated per-user data records, offline-capable AI agronomy, and role-based collaboration between farmers and plant pathologists.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[
              "Pixel-level foliar disease diagnosis + dual treatment plans",
              "9-language ICAR RAG voice advisor with automatic module routing",
              "FAO-56 Penman-Monteith drip ledger & AGMARKNET arbitrage",
            ].map((item) => (
              <div key={item} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <CheckCircle2 size={16} color="#34d399" style={{ flexShrink: 0 }} />
                <span style={{ fontFamily: MRP, fontSize: 13.5, color: "#d4ddd7" }}>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <p style={{ fontFamily: MRP, fontSize: 12.5, color: "#6f7d73", margin: 0 }}>
          © {new Date().getFullYear()} AgriGuard · Precision Crop Intelligence
        </p>
      </div>

      {/* Right Auth Form */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 20px" }}>
        <div style={{ width: "100%", maxWidth: 440 }}>
          <div className="lg:hidden" style={{ marginBottom: 24 }}>
            <button
              onClick={() => router.push("/")}
              style={{ display: "inline-flex", alignItems: "center", gap: 9, background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
            >
              <div style={{ width: 32, height: 32, borderRadius: 8, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Leaf size={16} color="#fff" />
              </div>
              <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text }}>AgriGuard</span>
            </button>
          </div>

          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 28, boxShadow: shadow(isDark, 2) }}>
            <div style={{ marginBottom: 22 }}>
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 22, color: d.text, margin: "0 0 6px", letterSpacing: "-0.02em" }}>
                Sign in to AgriGuard
              </h2>
              <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
                Access your farm ledger, diagnostics, and market intelligence.
              </p>
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <label style={{ fontFamily: MRP, fontWeight: 600, fontSize: 12.5, color: d.textSub, display: "block", marginBottom: 6 }}>
                  Email address
                </label>
                {inp(email, setEmail, "farmer@agriguard.in", "email")}
              </div>
              <div>
                <label style={{ fontFamily: MRP, fontWeight: 600, fontSize: 12.5, color: d.textSub, display: "block", marginBottom: 6 }}>
                  Password
                </label>
                {inp(password, setPassword, "••••••••", showPass ? "text" : "password",
                  <button type="button" onClick={() => setShowPass(!showPass)} style={{ background: "transparent", border: "none", cursor: "pointer", color: d.textMuted, padding: 0, display: "flex" }}>
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                )}
              </div>

              {error && (
                <div style={{ padding: "10px 12px", borderRadius: 8, background: "rgba(185,28,28,0.08)", border: "1px solid rgba(185,28,28,0.2)" }}>
                  <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.error, margin: 0 }}>{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  padding: "12px", borderRadius: 8, border: "none",
                  background: loading ? d.bgMuted : primaryBtn,
                  color: loading ? d.textMuted : primaryText,
                  fontFamily: PJS, fontWeight: 700, fontSize: 14, cursor: loading ? "not-allowed" : "pointer",
                  marginTop: 4,
                }}
              >
                {loading ? "Signing in…" : <><span>Sign in</span><ArrowRight size={15} /></>}
              </button>
            </form>

            {supabase && (
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
                  padding: "11px", borderRadius: 8, border: `1px solid ${d.border}`,
                  background: "transparent", color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 13.5,
                  cursor: loading ? "not-allowed" : "pointer", marginTop: 10, width: "100%",
                }}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" style={{ flexShrink: 0 }}>
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
                </svg>
                <span>Continue with Google</span>
              </button>
            )}

            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "20px 0 14px" }}>
              <div style={{ flex: 1, height: 1, background: d.border }} />
              <span style={{ fontFamily: MRP, fontSize: 11.5, fontWeight: 700, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Quick Demo Access
              </span>
              <div style={{ flex: 1, height: 1, background: d.border }} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {[
                { role: "farmer" as const, label: "Farmer", sub: "Farmer Workspace", icon: Sprout, color: "#166534" },
                { role: "buyer"  as const, label: "Direct Buyer", sub: "Direct Market", icon: ShoppingBag, color: "#0f766e" },
                { role: "seller" as const, label: "Input Seller", sub: "Seller Storefront", icon: Store, color: "#b45309" },
                { role: "expert" as const, label: "Agronomist", sub: "Expert Queue", icon: Microscope, color: "#c2410c" },
                { role: "admin"  as const, label: "Admin", sub: "Operations Console", icon: ShieldCheck, color: "#4338ca" },
              ].map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => demoLogin(item.role)}
                  disabled={loading}
                  style={{
                    padding: "10px 12px", borderRadius: 9,
                    border: `1px solid ${d.border}`, background: d.bgAlt,
                    cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 9,
                    transition: "border-color 0.15s",
                  }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = item.color)}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = d.border)}
                >
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: `${item.color}16`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <item.icon size={14} color={item.color} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 12.5, color: d.text, margin: 0 }}>{item.label}</p>
                    <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 18 }}>
            <button onClick={() => router.push("/")} style={{ background: "transparent", border: "none", cursor: "pointer", color: d.textMuted, fontFamily: MRP, fontSize: 12.5 }}>
              ← Back to home
            </button>
            <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textMuted, margin: 0 }}>
              <button onClick={() => router.push("/forgot-password")} style={{ background: "transparent", border: "none", cursor: "pointer", color: d.textSub, fontFamily: MRP, fontSize: 12.5, marginRight: 10 }}>
                Forgot password?
              </button>
              New here?{" "}
              <button onClick={() => router.push("/signup")} style={{ background: "transparent", border: "none", cursor: "pointer", color: primaryBtn, fontFamily: PJS, fontWeight: 700, fontSize: 12.5 }}>
                Create account
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

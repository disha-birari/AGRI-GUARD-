"use client";

import { useState, useEffect, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Leaf, Sun, Moon, Menu, X, ArrowRight } from "lucide-react";
import { useTheme } from "@/lib/context";
import { PJS, MRP } from "@/lib/ds";

const PUBLIC_LINKS = [
  { label: "Marketplace", href: "/marketplace" },
  { label: "Crop Doctor", href: "/crop-doctor" },
  { label: "Mandi Prices", href: "/mandi-prices" },
  { label: "Services", href: "/services" },
  { label: "About", href: "/about" },
  { label: "Help", href: "/help" },
];

export default function PublicShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isDark, toggle, d } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const primaryBtn = d.primary;
  const actionOrange = d.accent;

  return (
    <div style={{ fontFamily: MRP, background: d.bg, color: d.text, minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          borderBottom: scrolled ? `1px solid ${d.border}` : `1px solid ${d.border}`,
          background: scrolled ? (isDark ? "rgba(12,17,14,0.9)" : "rgba(247,247,244,0.9)") : d.bg,
          backdropFilter: scrolled ? "blur(14px)" : "none",
          transition: "background 0.2s, border-color 0.2s",
        }}
      >
        <div style={{ maxWidth: 1240, margin: "0 auto", padding: "0 24px", height: 68, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <button
            onClick={() => router.push("/")}
            style={{ display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
          >
            <div style={{ width: 32, height: 32, borderRadius: 8, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Leaf size={16} color="#fff" />
            </div>
            <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, letterSpacing: "-0.02em" }}>
              AgriGuard
            </span>
          </button>

          <nav className="hidden lg:flex" style={{ gap: 22, alignItems: "center" }}>
            {PUBLIC_LINKS.map(item => {
              const active = pathname === item.href;
              return (
                <button
                  key={item.href}
                  onClick={() => router.push(item.href)}
                  style={{
                    background: "transparent", border: "none", cursor: "pointer", padding: "4px 0",
                    fontFamily: MRP, fontWeight: active ? 700 : 600, fontSize: 14,
                    color: active ? primaryBtn : d.textSub,
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              onClick={toggle}
              aria-label="Toggle theme"
              style={{
                width: 36, height: 36, borderRadius: 8,
                border: `1px solid ${d.border}`, background: d.card,
                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: d.textSub,
              }}
            >
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              onClick={() => router.push("/login")}
              className="hidden md:inline-flex"
              style={{
                padding: "8px 15px", borderRadius: 8, border: `1px solid ${d.border}`,
                background: d.card, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 13.5, cursor: "pointer",
              }}
            >
              Sign in
            </button>
            <button
              onClick={() => router.push("/signup")}
              className="hidden md:inline-flex"
              style={{
                padding: "8px 17px", borderRadius: 8, border: "none",
                background: actionOrange, color: "#ffffff", fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer",
                alignItems: "center", gap: 6,
              }}
            >
              Get started <ArrowRight size={14} />
            </button>
            <button
              className="lg:hidden"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle menu"
              style={{ background: "transparent", border: "none", cursor: "pointer", color: d.text, padding: 4 }}
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div style={{ background: d.card, borderTop: `1px solid ${d.border}`, padding: "16px 24px 20px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
              {PUBLIC_LINKS.map(item => (
                <button
                  key={item.href}
                  onClick={() => { router.push(item.href); setMenuOpen(false); }}
                  style={{ textAlign: "left", background: "transparent", border: "none", cursor: "pointer", color: d.textSub, fontWeight: 600, fontSize: 14.5, padding: "4px 0" }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button onClick={() => router.push("/login")} style={{ padding: 11, borderRadius: 8, border: `1px solid ${d.border}`, background: "transparent", color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
                Sign in
              </button>
              <button onClick={() => router.push("/signup")} style={{ padding: 11, borderRadius: 8, border: "none", background: actionOrange, color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
                Get started
              </button>
            </div>
          </div>
        )}
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer style={{ borderTop: `1px solid ${d.border}`, background: d.card, padding: "36px 24px" }}>
        <div style={{ maxWidth: 1240, margin: "0 auto", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 28, height: 28, borderRadius: 7, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Leaf size={14} color="#fff" />
            </div>
            <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text }}>AgriGuard</span>
            <span style={{ fontFamily: MRP, fontSize: 12.5, color: d.textMuted, marginLeft: 8 }}>
              Precision Agronomy & Agricultural Trade
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
            {PUBLIC_LINKS.map(l => (
              <button key={l.href} onClick={() => router.push(l.href)} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: d.textSub }}>
                {l.label}
              </button>
            ))}
            <button onClick={() => router.push("/login")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: d.textSub }}>Sign in</button>
            <button onClick={() => router.push("/signup")} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: 600, color: actionOrange }}>Create account</button>
          </div>
        </div>
      </footer>
    </div>
  );
}

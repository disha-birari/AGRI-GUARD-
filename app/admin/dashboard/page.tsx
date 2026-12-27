"use client";

import { useState, useEffect, Suspense } from "react";
import type { ReactNode, CSSProperties } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Users, Activity, Camera, Globe, TrendingUp, ShieldCheck, Search } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useTheme } from "@/lib/context";
import { db, type LocalAccountRecord } from "@/lib/db";
import { PJS, MRP, shadow } from "@/lib/ds";

type RoleFilter = "all" | "farmer" | "buyer" | "seller" | "expert" | "admin";

function Card({ children, style = {}, d, isDark }: { children: ReactNode; style?: CSSProperties; d: any; isDark: boolean }) {
  return (
    <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1), ...style }}>
      {children}
    </div>
  );
}

type AdminSection = "overview" | "users" | "analytics";

function AdminDashboardInner() {
  const { d, isDark } = useTheme();
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawSection = searchParams.get("section");
  const section: AdminSection = rawSection === "users" || rawSection === "analytics" ? rawSection : "overview";
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [search, setSearch] = useState("");
  const [stats, setStats] = useState<{
    totalUsers: number;
    farmers: number;
    experts: number;
    admins: number;
    scansToday: number;
    activeToday: number;
    statesCovered: number;
    accuracyRate: string;
    weeklyScans: { day: string; scans: number }[];
    recentUsers: LocalAccountRecord[];
  }>({
    totalUsers: 0,
    farmers: 0,
    experts: 0,
    admins: 0,
    scansToday: 0,
    activeToday: 0,
    statesCovered: 0,
    accuracyRate: "—",
    weeklyScans: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => ({ day, scans: 0 })),
    recentUsers: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const fetchedStats = await db.getAdminStats();
        if (fetchedStats && active) setStats(fetchedStats);
      } catch (err) {
        console.error("Failed to load admin stats", err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => { active = false; };
  }, []);

  const filtered = stats.recentUsers.filter(u => {
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    const matchSearch = u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    return matchRole && matchSearch;
  });

  const roleColor: Record<string, string> = { farmer: "#c4501a", buyer: "#0f766e", seller: "#b45309", expert: "#436464", admin: "#456348" };
  const safeTotal = Math.max(1, stats.totalUsers);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 24, color: d.text, margin: "0 0 4px" }}>Admin Dashboard</h1>
          <p style={{ fontFamily: MRP, fontSize: 14, color: d.textMuted, margin: 0 }}>
            {loading ? "Loading live platform metrics…" : "Live user registry, scan activity, and analytics."}
          </p>
        </div>
        <div style={{ display: "flex", gap: 6, background: d.card, padding: 4, borderRadius: 10, border: `1px solid ${d.border}` }}>
          {([
            { id: "overview", label: "Overview" },
            { id: "users", label: "Users" },
            { id: "analytics", label: "Analytics" },
          ] as const).map(s => (
            <button
              key={s.id}
              onClick={() => router.replace(s.id === "overview" ? "/admin/dashboard" : `/admin/dashboard?section=${s.id}`)}
              style={{
                padding: "6px 14px",
                borderRadius: 7,
                border: "none",
                background: section === s.id ? d.primary : "transparent",
                color: section === s.id ? "#fff" : d.textMuted,
                fontFamily: MRP,
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Key metrics */}
      {(section === "overview" || section === "analytics") && (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 14, marginBottom: 24 }}>
        {[
          { label: "Registered Users", val: stats.totalUsers.toLocaleString("en-IN"), icon: Users, col: "#c4501a" },
          { label: "Active Accounts", val: stats.activeToday.toLocaleString("en-IN"), icon: Activity, col: "#436464" },
          { label: "Scans Today", val: stats.scansToday.toLocaleString("en-IN"), icon: Camera, col: "#456348" },
          { label: "Expert Reviewers", val: stats.experts.toLocaleString("en-IN"), icon: ShieldCheck, col: "#8b5e3c" },
          { label: "States Covered", val: String(stats.statesCovered), icon: Globe, col: "#436464" },
          { label: "Accuracy Rate", val: stats.accuracyRate, icon: TrendingUp, col: "#456348" },
        ].map((s, i) => (
          <Card key={i} d={d} isDark={isDark}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: `${s.col}14`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
              <s.icon size={17} color={s.col} />
            </div>
            <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 22, color: d.text, margin: "0 0 2px" }}>{s.val}</p>
            <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>{s.label}</p>
          </Card>
        ))}
      </div>
      )}

      {(section === "overview" || section === "analytics") && (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16, marginBottom: 16 }}>
        <Card d={d} isDark={isDark} style={{ gridColumn: "span 2" }}>
          <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 16px" }}>Weekly Scans</p>
          <div style={{ width: "100%", height: 200 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.weeklyScans} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(255,248,245,0.05)" : "rgba(35,26,19,0.05)"} vertical={false} />
                <XAxis dataKey="day" tick={{ fontFamily: MRP, fontSize: 11, fill: d.textMuted }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontFamily: MRP, fontSize: 11, fill: d.textMuted }} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v: any) => [Number(v).toLocaleString("en-IN"), "Scans"]} contentStyle={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 8, fontFamily: MRP, fontSize: 12 }} />
                <Bar dataKey="scans" fill="#c4501a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card d={d} isDark={isDark}>
          <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.1em", margin: "0 0 14px" }}>User Breakdown</p>
          {[
            { role: "Farmers", count: stats.farmers, col: "#c4501a" },
            { role: "Experts", count: stats.experts, col: "#436464" },
            { role: "Admins",  count: stats.admins,  col: "#456348" },
          ].map(({ role, count, col }) => {
            const pct = stats.totalUsers > 0 ? Math.round((count / safeTotal) * 100) : 0;
            return (
              <div key={role} style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontFamily: MRP, fontWeight: 600, fontSize: 13, color: d.text }}>{role}</span>
                  <span style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: col }}>{count.toLocaleString("en-IN")} <span style={{ fontFamily: MRP, fontWeight: 400, color: d.textMuted }}>({pct}%)</span></span>
                </div>
                <div style={{ height: 6, borderRadius: 999, background: d.bgMuted, overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", borderRadius: 999, background: col }} />
                </div>
              </div>
            );
          })}
        </Card>
      </div>
      )}

      {/* User management table */}
      {(section === "overview" || section === "users") && (
      <Card d={d} isDark={isDark}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
          <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.1em", margin: 0 }}>Registered Users</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <div style={{ position: "relative" }}>
              <Search size={13} color={d.textMuted} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search users…"
                style={{ padding: "7px 12px 7px 30px", borderRadius: 8, border: `1px solid ${d.border}`, background: isDark ? "rgba(255,248,245,0.05)" : d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, outline: "none", width: 180 }} />
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              {(["all", "farmer", "expert", "admin"] as RoleFilter[]).map(r => (
                <button key={r} onClick={() => setRoleFilter(r)} style={{ padding: "6px 12px", borderRadius: 7, border: `1px solid ${roleFilter === r ? "#c4501a" : d.border}`, background: roleFilter === r ? "rgba(196,80,26,0.1)" : "transparent", color: roleFilter === r ? "#c4501a" : d.textMuted, fontFamily: MRP, fontWeight: 600, fontSize: 12, cursor: "pointer", textTransform: "capitalize" }}>
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr", gap: 12, padding: "8px 12px", borderBottom: `1px solid ${d.border}` }}>
          {["Name", "Email", "Role", "State", "Joined"].map(h => (
            <p key={h} style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", margin: 0 }}>{h}</p>
          ))}
        </div>

        {filtered.map((u, i) => (
          <div key={u.id} style={{ display: "grid", gridTemplateColumns: "2fr 2fr 1fr 1fr 1fr", gap: 12, padding: "12px 12px", borderBottom: i < filtered.length - 1 ? `1px solid ${d.border}` : "none", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: "50%", background: roleColor[u.role] || "#c4501a", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: PJS, fontWeight: 800, fontSize: 10, color: "#fff", flexShrink: 0 }}>
                {u.name.slice(0, 2).toUpperCase()}
              </div>
              <p style={{ fontFamily: MRP, fontWeight: 600, fontSize: 13, color: d.text, margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.name}</p>
            </div>
            <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email}</p>
            <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: roleColor[u.role] || "#c4501a", background: `${roleColor[u.role] || "#c4501a"}12`, padding: "3px 9px", borderRadius: 999, textTransform: "capitalize", width: "fit-content" }}>{u.role}</span>
            <p style={{ fontFamily: MRP, fontSize: 12, color: d.textSub, margin: 0 }}>{u.state || "—"}</p>
            <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>{u.joined}</p>
          </div>
        ))}

        {filtered.length === 0 && (
          <div style={{ padding: "24px", textAlign: "center" }}>
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
              {stats.totalUsers === 0 ? "No registered users recorded yet." : "No users match your search."}
            </p>
          </div>
        )}
      </Card>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading admin dashboard…</div>}>
      <AdminDashboardInner />
    </Suspense>
  );
}

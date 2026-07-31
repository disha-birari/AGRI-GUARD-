"use client";

import { useState, useEffect, Suspense, type ElementType, type ReactNode } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard, Camera, CloudRain, IndianRupee,
  History, Bell, User, LogOut, Menu, X, Sun, Moon,
  Leaf, ChevronDown, ShieldCheck, Settings, Users,
  ShoppingBag, Tractor, Droplets, Plus, MapPin, Sprout, MessageSquare, PackageCheck,
  Search, Bookmark, Truck, Star, FileText, Store, Package, AlertCircle, ClipboardList
} from "lucide-react";
import { useAuth, useTheme, type Role } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import type { UILang } from "@/lib/i18n";

interface NavItem {
  label: string;
  path: string;
  icon: ElementType;
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const FARMER_GROUPS: NavGroup[] = [
  {
    title: "Farm Hub",
    items: [
      { label: "Overview",          path: "/app/dashboard",            icon: LayoutDashboard },
      { label: "My Farms",          path: "/app/dashboard?view=farms", icon: MapPin },
      { label: "My Crops",          path: "/app/dashboard?view=crops", icon: Sprout },
    ],
  },
  {
    title: "Agronomy & Alerts",
    items: [
      { label: "Crop Doctor",         path: "/app/scanner",      icon: Camera },
      { label: "Irrigation & Soil",   path: "/app/irrigation",   icon: Droplets },
      { label: "Weather & Alerts",    path: "/app/weather",      icon: CloudRain },
      { label: "Expert Consultation", path: "/app/consultation", icon: Users, badge: "Live" },
    ],
  },
  {
    title: "Markets & Services",
    items: [
      { label: "Mandi Prices",        path: "/app/markets",   icon: IndianRupee },
      { label: "Sell Produce",        path: "/marketplace",   icon: ShoppingBag },
      { label: "My Orders",           path: "/app/direct",    icon: PackageCheck },
      { label: "Equipment Rental",    path: "/app/machinery", icon: Tractor },
      { label: "Schemes & Insurance", path: "/app/schemes",   icon: ShieldCheck },
    ],
  },
  {
    title: "Account & Reports",
    items: [
      { label: "Messages",           path: "/app/notifications", icon: MessageSquare },
      { label: "Reports",            path: "/app/history",       icon: History },
      { label: "Profile & Settings", path: "/app/profile",       icon: User },
    ],
  },
];

const BUYER_GROUPS: NavGroup[] = [
  {
    title: "Procurement",
    items: [
      { label: "Overview",        path: "/buyer/dashboard",                 icon: LayoutDashboard },
      { label: "Find Produce",    path: "/buyer/dashboard?tab=marketplace", icon: Search },
      { label: "Saved Listings",  path: "/buyer/dashboard?tab=saved",       icon: Bookmark },
      { label: "My RFQs",         path: "/buyer/dashboard?tab=rfqs",        icon: FileText },
      { label: "Quotations",      path: "/buyer/dashboard?tab=quotes",      icon: Users },
    ],
  },
  {
    title: "Orders & Logistics",
    items: [
      { label: "Orders",              path: "/buyer/dashboard?tab=contracts",   icon: PackageCheck },
      { label: "Suppliers",           path: "/marketplace",                     icon: ShoppingBag },
      { label: "Delivery Tracking",   path: "/buyer/dashboard?tab=tracking",    icon: Truck },
      { label: "Invoices & Payments", path: "/buyer/dashboard?tab=settlements", icon: IndianRupee },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Messages",         path: "/app/notifications",          icon: MessageSquare },
      { label: "Reviews",          path: "/buyer/dashboard?tab=reviews",icon: Star },
      { label: "Business Profile", path: "/app/verification",           icon: ShieldCheck },
    ],
  },
];

const SELLER_GROUPS: NavGroup[] = [
  {
    title: "Storefront",
    items: [
      { label: "Overview",    path: "/seller/dashboard",                  icon: LayoutDashboard },
      { label: "My Store",    path: "/seller/dashboard?tab=store",        icon: Store },
      { label: "Add Product", path: "/seller/dashboard?tab=add-product",  icon: Plus },
      { label: "Inventory",   path: "/seller/dashboard?tab=inventory",    icon: Package },
    ],
  },
  {
    title: "Sales & Fulfilment",
    items: [
      { label: "Orders",          path: "/seller/dashboard?tab=orders",     icon: PackageCheck },
      { label: "Buyer Enquiries", path: "/seller/dashboard?tab=enquiries",  icon: MessageSquare },
      { label: "Quotations",      path: "/seller/dashboard?tab=quotations", icon: FileText },
      { label: "Delivery",        path: "/seller/dashboard?tab=delivery",   icon: Truck },
      { label: "Payments",        path: "/seller/dashboard?tab=payments",   icon: IndianRupee },
    ],
  },
  {
    title: "Trust & Account",
    items: [
      { label: "Reviews",           path: "/seller/dashboard?tab=reviews",  icon: Star },
      { label: "Verification",      path: "/app/verification",              icon: ShieldCheck },
      { label: "Business Settings", path: "/seller/dashboard?tab=settings", icon: Settings },
    ],
  },
];

const EXPERT_GROUPS: NavGroup[] = [
  {
    title: "Cases & Review",
    items: [
      { label: "Overview",         path: "/expert/dashboard",               icon: LayoutDashboard },
      { label: "New Cases",        path: "/expert/dashboard?tab=new-cases", icon: AlertCircle },
      { label: "Assigned Cases",   path: "/expert/dashboard?tab=assigned",  icon: ClipboardList },
      { label: "Diagnosis Review", path: "/expert/dashboard?tab=reviews",   icon: ShieldCheck },
    ],
  },
  {
    title: "Farmer Care",
    items: [
      { label: "Farmer Messages",  path: "/expert/dashboard?tab=chats",      icon: MessageSquare },
      { label: "Advisory Library", path: "/expert/dashboard?tab=library",    icon: FileText },
      { label: "Follow-ups",       path: "/expert/dashboard?tab=follow-ups", icon: History },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "My Credentials", path: "/app/verification",                 icon: ShieldCheck },
      { label: "Performance",    path: "/expert/dashboard?tab=performance", icon: Star },
    ],
  },
];

const ADMIN_GROUPS: NavGroup[] = [
  {
    title: "Platform",
    items: [
      { label: "Overview",      path: "/admin/dashboard?section=overview", icon: LayoutDashboard },
      { label: "Users & Roles", path: "/admin/dashboard?section=users",    icon: Users },
      { label: "Verification",  path: "/admin/verifications",              icon: ShieldCheck },
    ],
  },
  {
    title: "Marketplace & Ops",
    items: [
      { label: "Listings", path: "/admin/operations?tab=listings", icon: ShoppingBag },
      { label: "Orders",   path: "/admin/operations?tab=orders",   icon: PackageCheck },
      { label: "Payments", path: "/admin/operations?tab=payments", icon: IndianRupee },
      { label: "Disputes", path: "/admin/operations?tab=disputes", icon: AlertCircle },
      { label: "Experts",  path: "/admin/operations?tab=experts",  icon: Users },
    ],
  },
  {
    title: "Quality & Governance",
    items: [
      { label: "AI Quality",        path: "/admin/operations?tab=ai-quality",  icon: Camera },
      { label: "Market Data",       path: "/admin/operations?tab=market-data", icon: FileText },
      { label: "Reports",           path: "/admin/dashboard?section=analytics",icon: History },
      { label: "Platform Settings", path: "/admin/operations?tab=settings",    icon: Settings },
      { label: "Audit Logs",        path: "/admin/operations?tab=audit-logs",  icon: ClipboardList },
    ],
  },
];

const LANGS: UILang[] = ["English", "हिंदी", "தமிழ்", "తెలుగు", "मराठी"];

function AppLayoutInner({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: Role[];
}) {
  const { user, logout, loading } = useAuth();
  const { isDark, toggle, d, uiLang, setUiLang, t } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    } else if (!loading && user && allowedRoles && !allowedRoles.includes(user.role)) {
      const fallback =
        user.role === "expert"
          ? "/expert/dashboard"
          : user.role === "admin"
            ? "/admin/dashboard"
            : user.role === "buyer"
              ? "/buyer/dashboard"
              : user.role === "seller"
                ? "/seller/dashboard"
                : "/app/dashboard";
      router.push(fallback);
    }
  }, [loading, user, allowedRoles, router]);

  if (loading || !user || (allowedRoles && !allowedRoles.includes(user.role))) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: d.bg, color: d.textMuted, fontFamily: MRP, fontSize: 14 }}>
        Loading AgriGuard workspace…
      </div>
    );
  }

  const groups =
    user.role === "expert" ? EXPERT_GROUPS :
    user.role === "admin"  ? ADMIN_GROUPS  :
    user.role === "buyer"  ? BUYER_GROUPS  :
    user.role === "seller" ? SELLER_GROUPS : FARMER_GROUPS;

  const isItemActive = (itemPath: string) => {
    const [base, queryStr] = itemPath.split("?");
    if (queryStr) {
      if (pathname !== base) return false;
      const itemParams = new URLSearchParams(queryStr);
      for (const [k, v] of itemParams.entries()) {
        if (searchParams.get(k) !== v) return false;
      }
      return true;
    }
    const activeTab = searchParams.get("tab") || searchParams.get("view") || searchParams.get("section");
    if (pathname === base) {
      return !activeTab || activeTab === "overview";
    }
    const isDashboardRoot =
      base === "/app/dashboard" ||
      base === "/buyer/dashboard" ||
      base === "/seller/dashboard" ||
      base === "/expert/dashboard" ||
      base === "/admin/dashboard" ||
      base === "/admin/operations";
    return !isDashboardRoot && pathname.startsWith(base);
  };

  const allItems = groups.flatMap(g => g.items);
  const currentNavItem = allItems.find(item => isItemActive(item.path));
  const currentTitle = currentNavItem ? t(currentNavItem.label) : "AgriGuard";

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  const sidebarContent = (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Brand Header */}
      <div style={{ padding: "18px 18px 14px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
        <button
          onClick={() => router.push("/")}
          style={{ display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "none", cursor: "pointer", padding: 0, textAlign: "left" }}
        >
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(52,211,153,0.35)" }}>
            <Leaf size={15} color="#fff" />
          </div>
          <div>
            <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 15.5, color: "#f3f5f3", margin: 0, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
              AgriGuard
            </p>
            <p style={{ fontFamily: MRP, fontSize: 10.5, fontWeight: 600, color: "#8b978e", margin: "2px 0 0", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              {t(user.role === "expert" ? "Expert Portal" : user.role === "admin" ? "Admin Panel" : user.role === "buyer" ? "Buyer Portal" : user.role === "seller" ? "Seller Portal" : "Farmer Portal")}
            </p>
          </div>
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav style={{ flex: 1, padding: "12px 10px", overflowY: "auto" }}>
        {groups.map((group) => (
          <div key={group.title} style={{ marginBottom: 16 }}>
            <p style={{ fontFamily: MRP, fontWeight: 700, fontSize: 10, color: "rgba(255,255,255,0.38)", textTransform: "uppercase", letterSpacing: "0.09em", padding: "0 10px", margin: "0 0 6px" }}>
              {group.title}
            </p>
            {group.items.map((item) => {
              const active = isItemActive(item.path);
              return (
                <button
                  key={item.path + item.label}
                  onClick={() => { router.push(item.path); setSidebarOpen(false); }}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 10,
                    padding: "8px 10px", borderRadius: 8, border: "none",
                    marginBottom: 2, cursor: "pointer", textAlign: "left",
                    background: active ? "rgba(52,211,153,0.14)" : "transparent",
                    color: active ? "#ffffff" : "rgba(243,245,243,0.68)",
                    transition: "background 0.15s, color 0.15s",
                    position: "relative",
                  }}
                  onMouseEnter={e => { if (!active) e.currentTarget.style.background = "rgba(255,255,255,0.06)"; }}
                  onMouseLeave={e => { if (!active) e.currentTarget.style.background = "transparent"; }}
                >
                  {active && (
                    <span style={{ position: "absolute", left: 0, top: 6, bottom: 6, width: 3, borderRadius: "0 3px 3px 0", background: "#34d399" }} />
                  )}
                  <item.icon size={16} color={active ? "#34d399" : "rgba(243,245,243,0.58)"} style={{ flexShrink: 0 }} />
                  <span style={{ fontFamily: MRP, fontWeight: active ? 700 : 500, fontSize: 13.5, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {t(item.label)}
                  </span>
                  {item.badge && (
                    <span style={{
                      padding: "1px 7px", borderRadius: 5,
                      background: active ? "rgba(52,211,153,0.22)" : "rgba(255,255,255,0.08)",
                      color: active ? "#34d399" : "rgba(255,255,255,0.7)",
                      fontFamily: PJS, fontWeight: 700, fontSize: 10, letterSpacing: "0.02em",
                    }}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div style={{ padding: 10, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", borderRadius: 9, background: "rgba(255,255,255,0.05)" }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "#166534", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: PJS, fontWeight: 800, fontSize: 11.5, color: "#fff", flexShrink: 0 }}>
            {user.avatar}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 12.5, color: "#f3f5f3", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.name}</p>
            <p style={{ fontFamily: MRP, fontSize: 11, color: "#8b978e", margin: 0, textTransform: "capitalize" }}>{user.role}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Logout"
            style={{ background: "transparent", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.48)", padding: 4, borderRadius: 6 }}
            onMouseEnter={e => (e.currentTarget.style.color = "#fca5a5")}
            onMouseLeave={e => (e.currentTarget.style.color = "rgba(255,255,255,0.48)")}
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ display: "flex", height: "100vh", background: d.bg, overflow: "hidden", width: "100vw" }}>
      {/* Desktop Sidebar */}
      <aside className="hidden md:block" style={{ width: 248, flexShrink: 0, background: d.sidebar, height: "100%", overflowY: "auto", borderRight: "1px solid rgba(255,255,255,0.06)" }}>
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex" }}>
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(2px)" }} onClick={() => setSidebarOpen(false)} />
          <aside style={{ position: "relative", zIndex: 1, width: 264, background: d.sidebar, height: "100%", overflowY: "auto", flexShrink: 0 }}>
            <button onClick={() => setSidebarOpen(false)} style={{ position: "absolute", top: 16, right: 14, background: "transparent", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.65)", padding: 4 }}>
              <X size={18} />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, height: "100vh" }}>
        {/* Contextual Top Bar */}
        <header style={{ height: 60, borderBottom: `1px solid ${d.border}`, background: d.card, display: "flex", alignItems: "center", padding: "0 24px", gap: 12, flexShrink: 0 }}>
          <button className="md:hidden" onClick={() => setSidebarOpen(true)} style={{ background: "transparent", border: "none", cursor: "pointer", color: d.textSub, padding: 4 }}>
            <Menu size={20} />
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <span style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15, color: d.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {currentTitle}
            </span>
            {user.district && (
              <span className="hidden sm:inline-block" style={{ fontFamily: MRP, fontSize: 11.5, fontWeight: 600, color: d.textMuted, padding: "2px 8px", borderRadius: 5, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                {user.district}{user.state ? `, ${user.state}` : ""}
              </span>
            )}
          </div>

          <div style={{ flex: 1 }} />

          {user.role === "farmer" && pathname !== "/app/scanner" && (
            <button
              onClick={() => router.push("/app/scanner")}
              className="hidden sm:inline-flex"
              style={{
                alignItems: "center", gap: 6, padding: "7px 13px", borderRadius: 7, border: "none",
                background: primaryBtn, color: primaryText,
                fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer",
              }}
            >
              <Plus size={14} /> New Scan
            </button>
          )}

          {/* Language Selector */}
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setLangOpen(!langOpen)}
              style={{
                display: "flex", alignItems: "center", gap: 6, padding: "6px 11px",
                borderRadius: 7, border: `1px solid ${d.border}`, background: d.bgAlt,
                cursor: "pointer", color: d.textSub,
              }}
            >
              <span style={{ fontFamily: MRP, fontSize: 12.5, fontWeight: 600 }}>{uiLang}</span>
              <ChevronDown size={13} />
            </button>
            {langOpen && (
              <div style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, background: d.card, border: `1px solid ${d.border}`, borderRadius: 10, padding: 5, boxShadow: shadow(isDark, 2), zIndex: 50, minWidth: 132 }}>
                {LANGS.map(l => (
                  <button
                    key={l}
                    onClick={() => { setUiLang(l); setLangOpen(false); }}
                    style={{
                      display: "block", width: "100%", textAlign: "left", padding: "7px 10px",
                      borderRadius: 6, border: "none",
                      background: uiLang === l ? `${primaryBtn}16` : "transparent",
                      cursor: "pointer", fontFamily: MRP, fontSize: 13, fontWeight: uiLang === l ? 700 : 500,
                      color: uiLang === l ? primaryBtn : d.textSub,
                    }}
                  >
                    {l}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notifications */}
          <button
            onClick={() => router.push("/app/notifications")}
            aria-label="Notifications"
            style={{ position: "relative", width: 34, height: 34, borderRadius: 8, border: `1px solid ${d.border}`, background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: d.textSub }}
          >
            <Bell size={16} />
            <span style={{ position: "absolute", top: 6, right: 6, width: 7, height: 7, borderRadius: "50%", background: "#c2410c", border: `1.5px solid ${d.card}` }} />
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggle}
            aria-label="Toggle theme"
            style={{ width: 34, height: 34, borderRadius: 8, border: `1px solid ${d.border}`, background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: d.textSub }}
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {/* Avatar */}
          <button
            onClick={() => router.push("/app/profile")}
            title={user.name}
            style={{ width: 34, height: 34, borderRadius: 8, border: "none", background: "#166534", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: PJS, fontWeight: 800, fontSize: 12, color: "#fff", cursor: "pointer", flexShrink: 0 }}
          >
            {user.avatar}
          </button>
        </header>

        {/* Page Content */}
        <main style={{ flex: 1, overflowY: "auto", padding: "24px 28px" }}>
          <div style={{ maxWidth: 1320, margin: "0 auto" }}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function AppLayout({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: Role[];
}) {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>Loading AgriGuard workspace…</div>}>
      <AppLayoutInner allowedRoles={allowedRoles}>{children}</AppLayoutInner>
    </Suspense>
  );
}

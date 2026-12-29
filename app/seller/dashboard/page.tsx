"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Store,
  Plus,
  Package,
  PackageCheck,
  MessageSquare,
  FileText,
  Truck,
  IndianRupee,
  Star,
  ShieldCheck,
  Settings,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import AppLayout from "@/components/AppLayout";
import { useAuth, useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import {
  INPUT_CATEGORIES,
  type InputCategory,
  type InputProduct,
  type InputPurchaseOrder,
  type SellerStore,
} from "@/lib/input-marketplace";

type SellerTab =
  | "overview"
  | "store"
  | "add-product"
  | "inventory"
  | "orders"
  | "enquiries"
  | "quotations"
  | "delivery"
  | "payments"
  | "reviews"
  | "settings";

const TAB_LIST: { id: SellerTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "store", label: "My Store" },
  { id: "add-product", label: "Add Product" },
  { id: "inventory", label: "Inventory" },
  { id: "orders", label: "Orders" },
  { id: "enquiries", label: "Buyer Enquiries" },
  { id: "quotations", label: "Quotations" },
  { id: "delivery", label: "Delivery" },
  { id: "payments", label: "Payments" },
  { id: "reviews", label: "Reviews" },
  { id: "settings", label: "Business Settings" },
];

function SellerDashboardInner() {
  const { user } = useAuth();
  const { isDark, d } = useTheme();
  const router = useRouter();
  const searchParams = useSearchParams();

  const paramTab = searchParams.get("tab") as SellerTab | null;
  const activeTab: SellerTab = paramTab && TAB_LIST.some((t) => t.id === paramTab) ? paramTab : "overview";

  const [stores, setStores] = useState<SellerStore[]>([]);
  const [products, setProducts] = useState<InputProduct[]>([]);
  const [orders, setOrders] = useState<InputPurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [storeForm, setStoreForm] = useState({
    shopName: user?.shopName || "",
    address: "",
    licenceNumber: "",
    serviceablePincodes: "",
  });

  const [productForm, setProductForm] = useState({
    category: "seeds" as InputCategory,
    brand: "",
    name: "",
    packSize: "1 kg",
    unitPriceINR: "",
    stockQty: "10",
    cropsSupported: "",
    activeIngredient: "",
    registrationNumber: "",
    permittedUses: "",
    safetyWarnings: "",
    usageInstructions: "",
  });

  const setTab = (tab: SellerTab) => {
    setFeedback(null);
    router.push(tab === "overview" ? "/seller/dashboard" : `/seller/dashboard?tab=${tab}`);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/inputs", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load seller data.");
      const data = await res.json();
      setStores(Array.isArray(data.stores) ? data.stores : []);
      setProducts(Array.isArray(data.products) ? data.products : []);
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch {
      setFeedback({ type: "err", msg: "Could not reach /api/inputs right now." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const myStore = stores.find((s) => s.ownerId === user?.id) || stores[0];
  const myProducts = myStore ? products.filter((p) => p.storeId === myStore.id) : products;
  const lowStockCount = myProducts.filter((p) => p.stockQty <= 5).length;
  const openOrders = orders.filter((o) => o.status === "placed" || o.status === "dispatched");
  const totalRevenue = orders
    .filter((o) => o.paymentStatus === "webhook_verified_paid")
    .reduce((sum, o) => sum + o.totalINR, 0);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/inputs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_store",
          ownerId: user?.id || "seller-guest",
          ...storeForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save store.");
      setFeedback({ type: "ok", msg: `Store "${data.store.shopName}" created.` });
      await loadData();
    } catch (err: any) {
      setFeedback({ type: "err", msg: err.message || "Store creation failed." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/inputs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_product",
          storeId: myStore?.id,
          storeName: myStore?.shopName || user?.shopName || "Agri-Input Store",
          ...productForm,
          unitPriceINR: Number(productForm.unitPriceINR),
          stockQty: Number(productForm.stockQty),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not publish product.");
      setFeedback({ type: "ok", msg: `Listed "${data.product.name}" in your catalog.` });
      setProductForm({
        category: "seeds",
        brand: "",
        name: "",
        packSize: "1 kg",
        unitPriceINR: "",
        stockQty: "10",
        cropsSupported: "",
        activeIngredient: "",
        registrationNumber: "",
        permittedUses: "",
        safetyWarnings: "",
        usageInstructions: "",
      });
      await loadData();
    } catch (err: any) {
      setFeedback({ type: "err", msg: err.message || "Product listing failed." });
    } finally {
      setSubmitting(false);
    }
  };

  const cardStyle: React.CSSProperties = {
    background: d.card,
    border: `1px solid ${d.border}`,
    borderRadius: 12,
    padding: 20,
    boxShadow: shadow(isDark, 1),
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 8,
    border: `1px solid ${d.border}`,
    background: d.bgAlt,
    color: d.text,
    fontFamily: MRP,
    fontSize: 13.5,
    outline: "none",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontFamily: MRP,
    fontWeight: 600,
    fontSize: 12,
    color: d.textSub,
    marginBottom: 5,
  };

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 20px 60px" }}>
      {/* Header */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14, marginBottom: 20 }}>
        <div>
          <p style={{ fontFamily: MRP, fontSize: 11.5, fontWeight: 700, color: d.accent, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 4px" }}>
            Seller Workspace · Agri-Input Storefront
          </p>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 26, color: d.text, margin: 0, letterSpacing: "-0.02em" }}>
            {myStore?.shopName || user?.shopName || `${user?.name || "Seller"}'s Store`}
          </h1>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={loadData}
            style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              padding: "9px 14px", borderRadius: 8, border: `1px solid ${d.border}`,
              background: d.card, color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 13, cursor: "pointer",
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            onClick={() => setTab("add-product")}
            style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              padding: "9px 16px", borderRadius: 8, border: "none",
              background: d.accent, color: "#fff", fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer",
            }}
          >
            <Plus size={15} /> Add Product
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          style={{
            marginBottom: 16,
            padding: "11px 14px",
            borderRadius: 9,
            border: `1px solid ${feedback.type === "ok" ? "rgba(22,101,52,0.3)" : "rgba(185,28,28,0.3)"}`,
            background: feedback.type === "ok" ? "rgba(22,101,52,0.08)" : "rgba(185,28,28,0.08)",
            color: feedback.type === "ok" ? d.primary : d.error,
            fontFamily: MRP,
            fontSize: 13,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {feedback.type === "ok" ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14, marginBottom: 22 }}>
        {[
          { label: "Catalog Products", value: String(myProducts.length), sub: "Active input SKUs", icon: Package, color: d.primary, tab: "inventory" as SellerTab },
          { label: "Low Stock Alerts", value: String(lowStockCount), sub: "5 units or fewer", icon: AlertTriangle, color: lowStockCount > 0 ? d.accent : d.textMuted, tab: "inventory" as SellerTab },
          { label: "Open Orders", value: String(openOrders.length), sub: "Awaiting dispatch/delivery", icon: PackageCheck, color: "#0f766e", tab: "orders" as SellerTab },
          { label: "Verified Settlements", value: `₹${totalRevenue.toLocaleString("en-IN")}`, sub: "Webhook-verified payments only", icon: IndianRupee, color: d.primary, tab: "payments" as SellerTab },
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => setTab(kpi.tab)}
            style={{
              ...cardStyle,
              cursor: "pointer",
              textAlign: "left",
              transition: "border-color 0.15s, transform 0.15s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = kpi.color; e.currentTarget.style.transform = "translateY(-1px)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = d.border; e.currentTarget.style.transform = "translateY(0)"; }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontFamily: MRP, fontSize: 12, fontWeight: 600, color: d.textMuted }}>{kpi.label}</span>
              <kpi.icon size={16} color={kpi.color} />
            </div>
            <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 24, color: d.text, margin: "0 0 2px" }}>{kpi.value}</p>
            <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0 }}>{kpi.sub}</p>
          </button>
        ))}
      </div>

      {/* Quick Tab Bar */}
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 8, marginBottom: 18, borderBottom: `1px solid ${d.border}` }}>
        {TAB_LIST.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setTab(tab.id)}
              style={{
                padding: "7px 12px",
                borderRadius: 7,
                border: "none",
                background: active ? d.primary : "transparent",
                color: active ? (isDark ? "#052e16" : "#fff") : d.textSub,
                fontFamily: PJS,
                fontWeight: active ? 700 : 600,
                fontSize: 12.5,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
          <div style={cardStyle}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <Store size={17} color={d.primary} />
              <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: 0 }}>Store Readiness</h2>
            </div>
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 14px" }}>
              {myStore
                ? `${myStore.shopName} is registered${myStore.verified ? " with licence verification metadata." : " (pending licence verification)."}`
                : "No store profile has been created yet. Set up your shop details and serviceable PIN codes to start selling agricultural inputs."}
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                onClick={() => setTab("store")}
                style={{
                  padding: "8px 14px", borderRadius: 8, border: "none",
                  background: d.primary, color: isDark ? "#052e16" : "#fff",
                  fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer",
                  display: "inline-flex", alignItems: "center", gap: 5,
                }}
              >
                {myStore ? "Manage Store" : "Set Up Store"} <ArrowRight size={13} />
              </button>
              <button
                onClick={() => router.push("/app/verification")}
                style={{
                  padding: "8px 14px", borderRadius: 8, border: `1px solid ${d.border}`,
                  background: "transparent", color: d.text,
                  fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer",
                  display: "inline-flex", alignItems: "center", gap: 5,
                }}
              >
                <ShieldCheck size={13} /> Verification
              </button>
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <ShieldCheck size={17} color={d.accent} />
              <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 16, color: d.text, margin: 0 }}>Chemical Safety Guardrail</h2>
            </div>
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 12px" }}>
              Crop-protection products cannot be published without active ingredient, registration number, permitted uses, and safety warnings. AI cannot invent dosages.
            </p>
            <button
              onClick={() => setTab("add-product")}
              style={{
                padding: "8px 14px", borderRadius: 8, border: `1px solid ${d.border}`,
                background: "transparent", color: d.text,
                fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer",
              }}
            >
              Add Verified Product
            </button>
          </div>
        </div>
      )}

      {activeTab === "store" && (
        <div style={{ ...cardStyle, maxWidth: 620 }}>
          <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 18, color: d.text, margin: "0 0 6px" }}>My Store Profile</h2>
          <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 18px" }}>
            Configure your agricultural-input shop details, licence number, and serviceable PIN codes.
          </p>
          <form onSubmit={handleCreateStore} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label style={labelStyle}>Shop / Company Name *</label>
              <input
                style={inputStyle}
                required
                value={storeForm.shopName}
                onChange={(e) => setStoreForm((f) => ({ ...f, shopName: e.target.value }))}
                placeholder="e.g. Sahyadri Agri Inputs"
              />
            </div>
            <div>
              <label style={labelStyle}>Business Address</label>
              <input
                style={inputStyle}
                value={storeForm.address}
                onChange={(e) => setStoreForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="e.g. Market Yard Road, Nashik"
              />
            </div>
            <div>
              <label style={labelStyle}>Dealer / Input Licence Number</label>
              <input
                style={inputStyle}
                value={storeForm.licenceNumber}
                onChange={(e) => setStoreForm((f) => ({ ...f, licenceNumber: e.target.value }))}
                placeholder="Required for verified badge on chemical inputs"
              />
            </div>
            <div>
              <label style={labelStyle}>Serviceable PIN Codes (comma-separated)</label>
              <input
                style={inputStyle}
                value={storeForm.serviceablePincodes}
                onChange={(e) => setStoreForm((f) => ({ ...f, serviceablePincodes: e.target.value }))}
                placeholder="e.g. 422001, 422003, 422101"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              style={{
                alignSelf: "flex-start",
                padding: "10px 18px", borderRadius: 8, border: "none",
                background: d.primary, color: isDark ? "#052e16" : "#fff",
                fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer",
              }}
            >
              {submitting ? "Saving…" : myStore ? "Create New Store Entry" : "Create Store"}
            </button>
          </form>
        </div>
      )}

      {activeTab === "add-product" && (
        <div style={{ ...cardStyle, maxWidth: 720 }}>
          <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 18, color: d.text, margin: "0 0 6px" }}>Add Input Product</h2>
          <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: "0 0 18px" }}>
            Crop-protection products require full label safety metadata before publishing.
          </p>
          <form onSubmit={handleCreateProduct} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            <div>
              <label style={labelStyle}>Category</label>
              <select
                style={inputStyle}
                value={productForm.category}
                onChange={(e) => setProductForm((f) => ({ ...f, category: e.target.value as InputCategory }))}
              >
                {INPUT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Brand *</label>
              <input
                style={inputStyle}
                required
                value={productForm.brand}
                onChange={(e) => setProductForm((f) => ({ ...f, brand: e.target.value }))}
                placeholder="e.g. Syngenta / Mahyco"
              />
            </div>
            <div>
              <label style={labelStyle}>Product Name *</label>
              <input
                style={inputStyle}
                required
                value={productForm.name}
                onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Tomato Hybrid Seeds"
              />
            </div>
            <div>
              <label style={labelStyle}>Pack Size</label>
              <input
                style={inputStyle}
                value={productForm.packSize}
                onChange={(e) => setProductForm((f) => ({ ...f, packSize: e.target.value }))}
                placeholder="e.g. 500 g / 1 L"
              />
            </div>
            <div>
              <label style={labelStyle}>Unit Price (₹) *</label>
              <input
                style={inputStyle}
                type="number"
                min="1"
                required
                value={productForm.unitPriceINR}
                onChange={(e) => setProductForm((f) => ({ ...f, unitPriceINR: e.target.value }))}
                placeholder="450"
              />
            </div>
            <div>
              <label style={labelStyle}>Opening Stock Qty</label>
              <input
                style={inputStyle}
                type="number"
                min="0"
                value={productForm.stockQty}
                onChange={(e) => setProductForm((f) => ({ ...f, stockQty: e.target.value }))}
              />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Crops Supported (comma-separated)</label>
              <input
                style={inputStyle}
                value={productForm.cropsSupported}
                onChange={(e) => setProductForm((f) => ({ ...f, cropsSupported: e.target.value }))}
                placeholder="Tomato, Onion, Chilli"
              />
            </div>

            {productForm.category === "crop_protection" && (
              <>
                <div>
                  <label style={labelStyle}>Active Ingredient *</label>
                  <input
                    style={inputStyle}
                    required
                    value={productForm.activeIngredient}
                    onChange={(e) => setProductForm((f) => ({ ...f, activeIngredient: e.target.value }))}
                    placeholder="Exact label ingredient"
                  />
                </div>
                <div>
                  <label style={labelStyle}>Registration Number *</label>
                  <input
                    style={inputStyle}
                    required
                    value={productForm.registrationNumber}
                    onChange={(e) => setProductForm((f) => ({ ...f, registrationNumber: e.target.value }))}
                    placeholder="CIR-xxxxxx"
                  />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={labelStyle}>Permitted Uses * (comma-separated)</label>
                  <input
                    style={inputStyle}
                    required
                    value={productForm.permittedUses}
                    onChange={(e) => setProductForm((f) => ({ ...f, permittedUses: e.target.value }))}
                    placeholder="As stated on official product label"
                  />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={labelStyle}>Safety Warnings * (comma-separated)</label>
                  <input
                    style={inputStyle}
                    required
                    value={productForm.safetyWarnings}
                    onChange={(e) => setProductForm((f) => ({ ...f, safetyWarnings: e.target.value }))}
                    placeholder="Wear PPE, keep out of reach of children"
                  />
                </div>
              </>
            )}

            <div style={{ gridColumn: "1 / -1" }}>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  padding: "10px 20px", borderRadius: 8, border: "none",
                  background: d.accent, color: "#fff",
                  fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer",
                }}
              >
                {submitting ? "Publishing…" : "Publish Product"}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === "inventory" && (
        <div style={cardStyle}>
          <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 18, color: d.text, margin: "0 0 12px" }}>Inventory</h2>
          {loading ? (
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted }}>Loading catalog…</p>
          ) : myProducts.length === 0 ? (
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted }}>
              No products listed yet. Use <strong>Add Product</strong> to create your first SKU.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: MRP, fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${d.border}`, textAlign: "left", color: d.textMuted }}>
                    <th style={{ padding: "8px 10px" }}>Product</th>
                    <th style={{ padding: "8px 10px" }}>Category</th>
                    <th style={{ padding: "8px 10px" }}>Pack</th>
                    <th style={{ padding: "8px 10px" }}>Price</th>
                    <th style={{ padding: "8px 10px" }}>Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {myProducts.map((p) => (
                    <tr key={p.id} style={{ borderBottom: `1px solid ${d.border}` }}>
                      <td style={{ padding: "10px", color: d.text, fontWeight: 600 }}>{p.brand} · {p.name}</td>
                      <td style={{ padding: "10px", color: d.textSub }}>{p.category}</td>
                      <td style={{ padding: "10px", color: d.textSub }}>{p.packSize}</td>
                      <td style={{ padding: "10px", color: d.text }}>₹{p.unitPriceINR.toLocaleString("en-IN")}</td>
                      <td style={{ padding: "10px", color: p.stockQty <= 5 ? d.accent : d.primary, fontWeight: 700 }}>
                        {p.stockQty}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(activeTab === "orders" || activeTab === "delivery" || activeTab === "payments") && (
        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            {activeTab === "delivery" ? <Truck size={18} color={d.primary} /> : activeTab === "payments" ? <IndianRupee size={18} color={d.primary} /> : <PackageCheck size={18} color={d.primary} />}
            <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 18, color: d.text, margin: 0 }}>
              {activeTab === "delivery" ? "Delivery & Dispatch" : activeTab === "payments" ? "Payments & Settlements" : "Input Orders"}
            </h2>
          </div>
          {orders.length === 0 ? (
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
              No orders recorded yet. Orders placed by farmers on the agri-inputs marketplace will appear here with dispatch and webhook-verified payment status.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {orders.map((o) => (
                <div key={o.id} style={{ padding: 14, borderRadius: 9, border: `1px solid ${d.border}`, background: d.bgAlt, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 14, color: d.text, margin: 0 }}>{o.id}</p>
                    <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: "2px 0 0" }}>
                      {o.items.length} item(s) · PIN {o.deliveryPincode || "N/A"}
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 14, color: d.text, margin: 0 }}>₹{o.totalINR.toLocaleString("en-IN")}</p>
                    <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textSub, margin: "2px 0 0" }}>
                      {o.status} · {o.paymentStatus}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(activeTab === "enquiries" || activeTab === "quotations" || activeTab === "reviews" || activeTab === "settings") && (
        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            {activeTab === "enquiries" ? <MessageSquare size={18} color={d.primary} /> :
             activeTab === "quotations" ? <FileText size={18} color={d.primary} /> :
             activeTab === "reviews" ? <Star size={18} color={d.accent} /> :
             <Settings size={18} color={d.primary} />}
            <h2 style={{ fontFamily: PJS, fontWeight: 700, fontSize: 18, color: d.text, margin: 0 }}>
              {activeTab === "enquiries" ? "Buyer Enquiries" :
               activeTab === "quotations" ? "Quotations" :
               activeTab === "reviews" ? "Customer Reviews" :
               "Business Settings"}
            </h2>
          </div>
          <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
            {activeTab === "enquiries" && "Direct buyer enquiries about your seeds, fertilisers, equipment, or bulk input pricing will appear here."}
            {activeTab === "quotations" && "No active quotations yet. Once buyers send bulk input RFQs, you can issue and track quotes from this view."}
            {activeTab === "reviews" && "Verified customer ratings and feedback from completed orders will appear here. No sample reviews are fabricated."}
            {activeTab === "settings" && "Manage account capabilities (farmer + seller multi-role access), notification preferences, and payout onboarding via your verified payment provider."}
          </p>
          {activeTab === "settings" && (
            <button
              onClick={() => router.push("/app/verification")}
              style={{
                marginTop: 14, padding: "9px 14px", borderRadius: 8, border: `1px solid ${d.border}`,
                background: "transparent", color: d.text, fontFamily: PJS, fontWeight: 600, fontSize: 12.5, cursor: "pointer",
              }}
            >
              Open Business Verification
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function SellerDashboardPage() {
  return (
    <AppLayout allowedRoles={["seller", "admin"]}>
      <Suspense fallback={<div style={{ padding: 32 }}>Loading seller workspace…</div>}>
        <SellerDashboardInner />
      </Suspense>
    </AppLayout>
  );
}

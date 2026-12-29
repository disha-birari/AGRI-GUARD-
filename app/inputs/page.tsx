"use client";

import { useState, useEffect, type FormEvent } from "react";
import { Search, ShieldCheck, ShoppingCart, Package, Store, AlertTriangle, RotateCcw } from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { PJS, MRP, shadow } from "@/lib/ds";
import {
  INPUT_CATEGORIES,
  type InputCartItem,
  type InputCategory,
  type InputProduct,
  type InputPurchaseOrder,
  type SellerStore,
} from "@/lib/input-marketplace";
import { toast } from "sonner";

export default function AgriInputsPage() {
  const { user } = useAuth();
  const { d, isDark } = useTheme();

  const [tab, setTab] = useState<"browse" | "seller" | "orders">("browse");
  const [stores, setStores] = useState<SellerStore[]>([]);
  const [products, setProducts] = useState<InputProduct[]>([]);
  const [orders, setOrders] = useState<InputPurchaseOrder[]>([]);
  const [cart, setCart] = useState<InputCartItem[]>([]);

  // Filters
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<InputCategory | "">("");
  const [pincode, setPincode] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [selected, setSelected] = useState<InputProduct | null>(null);

  // Store form
  const [shopName, setShopName] = useState("");
  const [licenceNo, setLicenceNo] = useState("");
  const [servicePins, setServicePins] = useState("422001, 422002");

  // Product form
  const [pCat, setPCat] = useState<InputCategory>("seeds");
  const [pBrand, setPBrand] = useState("");
  const [pName, setPName] = useState("");
  const [pPack, setPPack] = useState("1 kg");
  const [pPrice, setPPrice] = useState(450);
  const [pStock, setPStock] = useState(50);
  const [pCrops, setPCrops] = useState("Tomato, Onion");
  const [pIngredient, setPIngredient] = useState("");
  const [pRegNo, setPRegNo] = useState("");
  const [pPermitted, setPPermitted] = useState("");
  const [pWarnings, setPWarnings] = useState("");

  const [checkoutPin, setCheckoutPin] = useState("");
  const [returnReason, setReturnReason] = useState<Record<string, string>>({});

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  const loadInputs = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (pincode) params.set("pincode", pincode);
    if (verifiedOnly) params.set("verifiedOnly", "true");
    try {
      const res = await fetch(`/api/inputs?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setStores(json.stores || []);
        setProducts(json.products || []);
        setOrders(json.orders || []);
        if (!selected && json.products?.length > 0) setSelected(json.products[0]);
      }
    } catch {
      // Ignore network errors
    }
  };

  useEffect(() => {
    loadInputs();
  }, [q, category, pincode, verifiedOnly]);

  const addToCart = (p: InputProduct) => {
    if (p.stockQty <= 0) {
      toast.error("Out of stock.");
      return;
    }
    setCart(prev => {
      const existing = prev.find(i => i.productId === p.id);
      if (existing) {
        return prev.map(i => (i.productId === p.id ? { ...i, quantity: Math.min(p.stockQty, i.quantity + 1) } : i));
      }
      return [...prev, { productId: p.id, name: p.name, packSize: p.packSize, unitPriceINR: p.unitPriceINR, quantity: 1, storeId: p.storeId }];
    });
    toast.success(`Added ${p.name} to cart.`);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    const res = await fetch("/api/inputs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "place_order",
        buyerId: user?.id || "farmer-guest",
        items: cart,
        deliveryPincode: checkoutPin,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Order failed.");
      return;
    }
    setCart([]);
    toast.success(`Order ${json.order.id} placed (stock reserved).`);
    setTab("orders");
    loadInputs();
  };

  const handleCreateStore = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/inputs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_store",
        ownerId: user?.id || "seller-guest",
        shopName,
        licenceNumber: licenceNo,
        serviceablePincodes: servicePins,
      }),
    });
    if (res.ok) {
      toast.success("Seller shop profile saved.");
      setShopName("");
      loadInputs();
    }
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/inputs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_product",
        storeId: stores[0]?.id,
        category: pCat,
        brand: pBrand,
        name: pName,
        packSize: pPack,
        unitPriceINR: pPrice,
        stockQty: pStock,
        cropsSupported: pCrops,
        activeIngredient: pIngredient,
        registrationNumber: pRegNo,
        permittedUses: pPermitted,
        safetyWarnings: pWarnings,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Could not add product.");
      return;
    }
    toast.success("Input product listed.");
    setPName("");
    setPBrand("");
    setTab("browse");
    loadInputs();
  };

  const handleReturn = async (poId: string) => {
    const reason = returnReason[poId]?.trim();
    if (!reason) {
      toast.error("Please enter a return / complaint reason.");
      return;
    }
    const res = await fetch("/api/inputs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request_return", purchaseOrderId: poId, buyerId: user?.id || "farmer-guest", reason }),
    });
    if (res.ok) {
      toast.success("Return request submitted.");
      setReturnReason(p => ({ ...p, [poId]: "" }));
    }
  };

  const cartTotal = cart.reduce((s, i) => s + i.unitPriceINR * i.quantity, 0);

  return (
    <div style={{ maxWidth: 1320, margin: "0 auto", padding: "24px 20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 26, color: d.text, margin: "0 0 4px" }}>
            Agri-Inputs Store & Seller Desk
          </h1>
          <p style={{ fontFamily: MRP, fontSize: 13.5, color: d.textMuted, margin: 0 }}>
            Buy verified seeds, fertilisers, bio-inputs, drip kits, tools & machinery with mandatory label and safety details.
          </p>
        </div>
        <button onClick={() => setTab("orders")} style={{ padding: "9px 14px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
          <ShoppingCart size={15} /> Cart ({cart.reduce((s, i) => s + i.quantity, 0)}) · ₹{cartTotal}
        </button>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", background: d.bgAlt, padding: 4, borderRadius: 10, border: `1px solid ${d.border}`, marginBottom: 18 }}>
        {([
          { id: "browse", label: `Browse Inputs (${products.length})` },
          { id: "seller", label: `Seller Store Desk (${stores.length})` },
          { id: "orders", label: `Cart, Orders & Returns (${orders.length})` },
        ] as const).map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              flex: 1, minWidth: 160, padding: "9px 12px", borderRadius: 8, border: "none",
              background: tab === t.id ? d.card : "transparent",
              color: tab === t.id ? d.text : d.textMuted,
              fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer",
              boxShadow: tab === t.id ? shadow(isDark, 1) : "none",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "browse" && (
        <div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
            <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
              <Search size={14} color={d.textMuted} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search crop, product, brand, or active ingredient..." style={{ width: "100%", padding: "9px 10px 9px 32px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13, boxSizing: "border-box" }} />
            </div>
            <select value={category} onChange={e => setCategory(e.target.value as any)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13 }}>
              <option value="">All 8 Categories</option>
              {INPUT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <input value={pincode} onChange={e => setPincode(e.target.value)} placeholder="PIN code" style={{ width: 110, padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontSize: 13 }} />
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontFamily: MRP, color: d.textSub, cursor: "pointer" }}>
              <input type="checkbox" checked={verifiedOnly} onChange={e => setVerifiedOnly(e.target.checked)} />
              Verified seller
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, alignContent: "start" }}>
              {products.length === 0 ? (
                <div style={{ padding: 36, borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, textAlign: "center", gridColumn: "1 / -1" }}>
                  <Package size={28} color={d.textMuted} style={{ margin: "0 auto 8px" }} />
                  <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 15, color: d.text, margin: "0 0 4px" }}>No agri-input products listed yet</p>
                  <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>Open the Seller Store Desk tab to add verified seeds, fertilisers, equipment, or crop-protection products.</p>
                </div>
              ) : products.map(p => (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(p)}
                  onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(p); } }}
                  style={{ background: d.card, border: `1.5px solid ${selected?.id === p.id ? primaryBtn : d.border}`, borderRadius: 12, padding: 16, cursor: "pointer" }}
                >
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 10.5, color: primaryBtn, textTransform: "uppercase" }}>{p.category.replace(/_/g, " ")}</span>
                  <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 15.5, color: d.text, margin: "3px 0" }}>{p.name}</h3>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: "0 0 10px" }}>{p.brand} · {p.packSize} · Stock: {p.stockQty}</p>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontFamily: PJS, fontSize: 17, color: d.text }}>₹{p.unitPriceINR}</strong>
                    <button onClick={e => { e.stopPropagation(); addToCart(p); }} style={{ padding: "7px 12px", borderRadius: 7, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
                      Add to Cart
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <aside style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18, height: "fit-content" }}>
              {selected ? (
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>LABEL & SAFETY INFO</span>
                    {selected.storeVerified && <ShieldCheck size={13} color={primaryBtn} />}
                  </div>
                  <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 17, color: d.text, margin: "0 0 6px" }}>{selected.name}</h2>
                  <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textSub, margin: "0 0 10px" }}>
                    Seller: <strong>{selected.storeName}</strong><br />
                    Pack: {selected.packSize} · Crops: {selected.cropsSupported.join(", ") || "See label"}
                  </p>
                  {selected.category === "crop_protection" && (
                    <div style={{ padding: 12, borderRadius: 9, background: "rgba(194,65,12,0.08)", border: "1px solid rgba(194,65,12,0.28)", marginBottom: 12 }}>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 12, color: "#c2410c", margin: "0 0 4px", display: "flex", alignItems: "center", gap: 5 }}>
                        <AlertTriangle size={13} /> Mandatory Chemical Safety Label
                      </p>
                      <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.text, margin: "0 0 2px" }}><strong>Active Ingredient:</strong> {selected.activeIngredient}</p>
                      <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.text, margin: "0 0 2px" }}><strong>Registration No:</strong> {selected.registrationNumber}</p>
                      <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.text, margin: "0 0 2px" }}><strong>Permitted Uses:</strong> {selected.permittedUses.join(", ")}</p>
                      <p style={{ fontFamily: MRP, fontSize: 11.5, color: "#b91c1c", margin: 0 }}><strong>Warnings:</strong> {selected.safetyWarnings.join("; ")}</p>
                    </div>
                  )}
                  <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: "0 0 12px" }}>
                    AI never invents chemical dosages from a product listing. Always verify the physical container label.
                  </p>
                  <button onClick={() => addToCart(selected)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                    Add {selected.packSize} to Cart (₹{selected.unitPriceINR})
                  </button>
                </div>
              ) : (
                <p style={{ fontFamily: MRP, fontSize: 12.5, color: d.textMuted, margin: 0 }}>Select a product to view label, registration, and safety details.</p>
              )}
            </aside>
          </div>
        </div>
      )}

      {tab === "seller" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleCreateStore} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <Store size={16} color={primaryBtn} />
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>Create / Update Seller Shop</h2>
            </div>
            <input required value={shopName} onChange={e => setShopName(e.target.value)} placeholder="Shop / company name" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <input value={licenceNo} onChange={e => setLicenceNo(e.target.value)} placeholder="Dealer / licence number (for verified badge)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <input value={servicePins} onChange={e => setServicePins(e.target.value)} placeholder="Serviceable PIN codes (comma-separated)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            <button type="submit" style={{ padding: 10, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>Save Shop Profile</button>
          </form>

          <form onSubmit={handleCreateProduct} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>Add Agri-Input Product</h2>
            <select value={pCat} onChange={e => setPCat(e.target.value as InputCategory)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }}>
              {INPUT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input required value={pBrand} onChange={e => setPBrand(e.target.value)} placeholder="Brand" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
              <input required value={pName} onChange={e => setPName(e.target.value)} placeholder="Product name" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <input value={pPack} onChange={e => setPPack(e.target.value)} placeholder="Pack size" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
              <input type="number" min={1} value={pPrice} onChange={e => setPPrice(Number(e.target.value))} placeholder="Price ₹" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
              <input type="number" min={0} value={pStock} onChange={e => setPStock(Number(e.target.value))} placeholder="Stock" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            </div>
            <input value={pCrops} onChange={e => setPCrops(e.target.value)} placeholder="Crops supported (comma-separated)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
            {pCat === "crop_protection" && (
              <>
                <input required value={pIngredient} onChange={e => setPIngredient(e.target.value)} placeholder="Active ingredient (required)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
                <input required value={pRegNo} onChange={e => setPRegNo(e.target.value)} placeholder="CIBRC Registration No. (required)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
                <input required value={pPermitted} onChange={e => setPPermitted(e.target.value)} placeholder="Permitted uses (comma-separated)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
                <input required value={pWarnings} onChange={e => setPWarnings(e.target.value)} placeholder="Safety warnings (comma-separated)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
              </>
            )}
            <button type="submit" style={{ padding: 10, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>Publish Product</button>
          </form>
        </div>
      )}

      {tab === "orders" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {cart.length > 0 && (
            <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 18 }}>
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: "0 0 10px" }}>Your Cart ({cart.length})</h2>
              {cart.map(i => (
                <div key={i.productId} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontFamily: MRP, padding: "4px 0", color: d.textSub }}>
                  <span>{i.name} ({i.packSize}) × {i.quantity}</span>
                  <strong>₹{i.unitPriceINR * i.quantity}</strong>
                </div>
              ))}
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                <input value={checkoutPin} onChange={e => setCheckoutPin(e.target.value)} placeholder="Delivery PIN code" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 13 }} />
                <button onClick={handleCheckout} style={{ padding: "9px 18px", borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                  Place Order (₹{cartTotal})
                </button>
              </div>
            </div>
          )}

          {orders.map(o => (
            <div key={o.id} style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                <div>
                  <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>{o.id} · Status: {o.status} · Payment: {o.paymentStatus}</span>
                  <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 15, color: d.text, margin: "2px 0" }}>Total: ₹{o.totalINR.toLocaleString("en-IN")}</p>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input value={returnReason[o.id] || ""} onChange={e => setReturnReason(p => ({ ...p, [o.id]: e.target.value }))} placeholder="Complaint / return reason" style={{ flex: 1, minWidth: 180, padding: "7px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontSize: 12.5 }} />
                <button onClick={() => handleReturn(o.id)} style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <RotateCcw size={13} /> Request Return
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

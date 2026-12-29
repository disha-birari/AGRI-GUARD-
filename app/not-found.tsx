import Link from "next/link";
import { Leaf, Home, ShoppingBag, LogIn } from "lucide-react";

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 20px",
        background: "#f8f7f3",
      }}
    >
      <div
        style={{
          maxWidth: 480,
          width: "100%",
          background: "#ffffff",
          border: "1px solid #e2e5df",
          borderRadius: 16,
          padding: 36,
          textAlign: "center",
          boxShadow: "0 8px 24px rgba(15, 26, 20, 0.06)",
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            background: "#166534",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 18px",
          }}
        >
          <Leaf size={24} color="#ffffff" />
        </div>
        <p
          style={{
            fontSize: 12,
            fontWeight: 800,
            color: "#c2410c",
            textTransform: "uppercase",
            letterSpacing: "0.1em",
            margin: "0 0 6px",
          }}
        >
          Error 404
        </p>
        <h1
          style={{
            fontSize: 25,
            fontWeight: 800,
            color: "#111a14",
            margin: "0 0 10px",
            letterSpacing: "-0.02em",
          }}
        >
          Page not found
        </h1>
        <p
          style={{
            fontSize: 14,
            color: "#526058",
            margin: "0 0 26px",
            lineHeight: 1.55,
          }}
        >
          The AgriGuard page you&apos;re looking for doesn&apos;t exist or may
          have been moved. Jump back into your workspace below.
        </p>
        <div
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 18px",
              borderRadius: 9,
              background: "#166534",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: 13.5,
              textDecoration: "none",
            }}
          >
            <Home size={15} /> Go home
          </Link>
          <Link
            href="/marketplace"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 16px",
              borderRadius: 9,
              border: "1px solid #d4d9d1",
              background: "#ffffff",
              color: "#111a14",
              fontWeight: 600,
              fontSize: 13.5,
              textDecoration: "none",
            }}
          >
            <ShoppingBag size={15} /> Marketplace
          </Link>
          <Link
            href="/login"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 16px",
              borderRadius: 9,
              border: "1px solid #d4d9d1",
              background: "#ffffff",
              color: "#111a14",
              fontWeight: 600,
              fontSize: 13.5,
              textDecoration: "none",
            }}
          >
            <LogIn size={15} /> Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

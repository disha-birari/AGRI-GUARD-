"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("AgriGuard route error:", error);
  }, [error]);

  return (
    <div
      style={{
        minHeight: "70vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 20px",
        background: "#f8f7f3",
      }}
    >
      <div
        style={{
          maxWidth: 460,
          width: "100%",
          background: "#ffffff",
          border: "1px solid #e2e5df",
          borderRadius: 16,
          padding: 32,
          textAlign: "center",
          boxShadow: "0 8px 24px rgba(15, 26, 20, 0.06)",
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            background: "rgba(194, 65, 12, 0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 18px",
          }}
        >
          <AlertTriangle size={24} color="#c2410c" />
        </div>
        <h1
          style={{
            fontSize: 22,
            fontWeight: 800,
            color: "#111a14",
            margin: "0 0 8px",
            letterSpacing: "-0.02em",
          }}
        >
          Something went wrong
        </h1>
        <p
          style={{
            fontSize: 14,
            color: "#526058",
            margin: "0 0 22px",
            lineHeight: 1.55,
          }}
        >
          An unexpected error occurred while loading this page. Your farm and
          marketplace records have not been altered.
        </p>
        {error.digest && (
          <p
            style={{
              fontSize: 11.5,
              color: "#738079",
              fontFamily: "monospace",
              margin: "0 0 20px",
            }}
          >
            Reference ID: {error.digest}
          </p>
        )}
        <div
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={reset}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 18px",
              borderRadius: 9,
              border: "none",
              background: "#166534",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: 13.5,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={15} /> Try again
          </button>
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 18px",
              borderRadius: 9,
              border: "1px solid #d4d9d1",
              background: "#ffffff",
              color: "#111a14",
              fontWeight: 600,
              fontSize: 13.5,
              textDecoration: "none",
            }}
          >
            <Home size={15} /> Back home
          </Link>
        </div>
      </div>
    </div>
  );
}

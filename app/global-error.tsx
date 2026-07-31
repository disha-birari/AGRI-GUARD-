"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("AgriGuard global error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f1a14",
          color: "#f3f5f3",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: 24,
        }}
      >
        <div
          style={{
            maxWidth: 460,
            width: "100%",
            background: "#16241c",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 16,
            padding: 32,
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "rgba(251, 146, 60, 0.14)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 18px",
            }}
          >
            <AlertTriangle size={24} color="#fb923c" />
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 8px" }}>
            AgriGuard encountered a critical error
          </h1>
          <p
            style={{
              fontSize: 14,
              color: "#a7b4ac",
              margin: "0 0 22px",
              lineHeight: 1.55,
            }}
          >
            We couldn&apos;t render the application layout. Reload to restore
            your session safely.
          </p>
          {error.digest && (
            <p
              style={{
                fontSize: 11.5,
                color: "#8b978e",
                fontFamily: "monospace",
                margin: "0 0 20px",
              }}
            >
              Reference ID: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={reset}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "11px 20px",
              borderRadius: 9,
              border: "none",
              background: "#34d399",
              color: "#052e16",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={15} /> Reload AgriGuard
          </button>
        </div>
      </body>
    </html>
  );
}

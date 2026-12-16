"use client";

import type { ReactNode } from "react";
import { useTheme } from "@/lib/context";
import { PJS, MRP } from "@/lib/ds";

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <span key={idx}>{part}</span>;
  });
}

/**
 * Renders structured AI agronomy responses (headings, bullet lists, callouts, and Markdown tables)
 * cleanly without external heavy Markdown runtime dependencies.
 */
export function StructuredAIResponse({ content }: { content: string }) {
  const { d } = useTheme();
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      i++;
      continue;
    }

    // Markdown table block
    if (line.startsWith("|") && i + 1 < lines.length && lines[i + 1].trim().startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const rows = tableLines
        .filter(r => !/^\|[\s:-]+\|/.test(r))
        .map(r => r.split("|").slice(1, -1).map(c => c.trim()));
      const [header, ...body] = rows;
      if (header && header.length > 0) {
        blocks.push(
          <div key={`tbl-${i}`} style={{ overflowX: "auto", margin: "8px 0" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, fontFamily: MRP }}>
              <thead>
                <tr>
                  {header.map((h, hi) => (
                    <th key={hi} style={{ textAlign: "left", padding: "6px 10px", borderBottom: `1px solid ${d.border}`, fontFamily: PJS, fontWeight: 700, color: d.text }}>
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci} style={{ padding: "6px 10px", borderBottom: `1px solid ${d.border}`, color: d.textSub }}>
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // Heading
    if (line.startsWith("### ") || line.startsWith("## ")) {
      const headingText = line.replace(/^#{2,3}\s+/, "");
      blocks.push(
        <p key={`h-${i}`} style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: d.text, margin: "8px 0 4px" }}>
          {renderInline(headingText)}
        </p>
      );
      i++;
      continue;
    }

    // Bullet list block
    if (/^[-*•]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && (/^[-*•]\s+/.test(lines[i].trim()) || /^\d+\.\s+/.test(lines[i].trim()))) {
        listItems.push(lines[i].trim().replace(/^([-*•]|\d+\.)\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} style={{ margin: "4px 0 6px", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 3 }}>
          {listItems.map((item, li) => (
            <li key={li} style={{ fontFamily: MRP, fontSize: 13.5, lineHeight: 1.55, color: "inherit" }}>
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Normal paragraph
    blocks.push(
      <p key={`p-${i}`} style={{ fontFamily: MRP, fontSize: 13.5, lineHeight: 1.55, margin: "0 0 6px", color: "inherit" }}>
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div>{blocks}</div>;
}

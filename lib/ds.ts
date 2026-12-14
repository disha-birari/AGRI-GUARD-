export const PJS = "var(--font-plus-jakarta), 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
export const MRP = "var(--font-manrope), 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif";

export const light = {
  bg:            "#f7f7f4",
  bgAlt:         "#f0efe9",
  bgMuted:       "#e8e6de",
  card:          "#ffffff",
  border:        "#e3e1d8",
  text:          "#161916",
  textSub:       "#454b45",
  textMuted:     "#6f766f",
  primary:       "#166534",
  onPrimary:     "#ffffff",
  accent:        "#c2410c",
  teal:          "#0f766e",
  green:         "#15803d",
  error:         "#b91c1c",
  sidebar:       "#0f1a14",
  sidebarActive: "#166534",
};

export const dark = {
  bg:            "#0c110e",
  bgAlt:         "#121915",
  bgMuted:       "#19231d",
  card:          "#131b16",
  border:        "rgba(255,255,255,0.09)",
  text:          "#f3f5f3",
  textSub:       "#cbd3cd",
  textMuted:     "#8b978e",
  primary:       "#34d399",
  onPrimary:     "#052e16",
  accent:        "#fb923c",
  teal:          "#2dd4bf",
  green:         "#4ade80",
  error:         "#fca5a5",
  sidebar:       "#080d0a",
  sidebarActive: "#166534",
};

export type DS = typeof light;

export function shadow(isDark: boolean, level: 1 | 2 | 3 = 1) {
  if (isDark) {
    return [
      "0 1px 2px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.03)",
      "0 8px 24px rgba(0,0,0,0.45), 0 1px 2px rgba(0,0,0,0.3)",
      "0 20px 48px rgba(0,0,0,0.6)",
    ][level - 1];
  }
  return [
    "0 1px 2px rgba(16,24,18,0.04), 0 1px 3px rgba(16,24,18,0.03)",
    "0 6px 20px rgba(16,24,18,0.06), 0 2px 6px rgba(16,24,18,0.03)",
    "0 20px 44px rgba(16,24,18,0.10), 0 4px 12px rgba(16,24,18,0.04)",
  ][level - 1];
}

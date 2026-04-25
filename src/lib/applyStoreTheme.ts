import type { Store } from "@/types/store";

/** Applies the store's accent color, font family, and theme mode as CSS variables on the root. */
export function applyStoreTheme(store: Pick<Store, "accent_color" | "font_family" | "theme_mode">) {
  const root = document.documentElement;
  root.style.setProperty("--primary", store.accent_color);
  root.style.setProperty("--accent", store.accent_color);
  root.style.setProperty("--ring", store.accent_color);
  // derive a slightly lighter glow from same hue
  const parts = store.accent_color.split(" ");
  if (parts.length === 3) {
    const h = parts[0]; const s = parts[1]; const l = Math.min(80, parseInt(parts[2]) + 8) + "%";
    root.style.setProperty("--primary-glow", `${h} ${s} ${l}`);
    root.style.setProperty("--gradient-primary", `linear-gradient(135deg, hsl(${store.accent_color}), hsl(${h} ${s} ${l}))`);
  }
  root.style.setProperty("--display-font", `'${store.font_family}', 'Sora', sans-serif`);
  if (store.theme_mode === "light") {
    root.style.setProperty("--background", "0 0% 99%");
    root.style.setProperty("--foreground", "240 10% 8%");
    root.style.setProperty("--card", "0 0% 100%");
    root.style.setProperty("--card-foreground", "240 10% 8%");
    root.style.setProperty("--secondary", "240 5% 95%");
    root.style.setProperty("--muted", "240 5% 94%");
    root.style.setProperty("--muted-foreground", "240 5% 40%");
    root.style.setProperty("--border", "240 6% 90%");
    root.style.setProperty("--input", "240 6% 90%");
  } else {
    root.style.setProperty("--background", "240 10% 4%");
    root.style.setProperty("--foreground", "0 0% 98%");
    root.style.setProperty("--card", "240 8% 7%");
    root.style.setProperty("--card-foreground", "0 0% 98%");
    root.style.setProperty("--secondary", "240 6% 12%");
    root.style.setProperty("--muted", "240 6% 11%");
    root.style.setProperty("--muted-foreground", "240 5% 60%");
    root.style.setProperty("--border", "240 6% 14%");
    root.style.setProperty("--input", "240 6% 14%");
  }
}

export function resetTheme() {
  const root = document.documentElement;
  ["--primary","--accent","--ring","--primary-glow","--gradient-primary","--background","--foreground","--card","--card-foreground","--secondary","--muted","--muted-foreground","--border","--input","--display-font"].forEach(v => root.style.removeProperty(v));
}
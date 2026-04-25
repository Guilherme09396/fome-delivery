export type WeekHours = Record<
  "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun",
  { open: string; close: string; closed: boolean }
>;

export type Store = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  cuisine: string | null;
  logo_url: string | null;
  banner_url: string | null;
  accent_color: string;
  font_family: string;
  theme_mode: "dark" | "light";
  menu_layout: "list" | "grid" | "featured";
  hours: WeekHours;
  delivery_radius_km: number;
  delivery_fee: number;
  min_order: number;
  is_active: boolean;
  is_paused: boolean;
};

export type MenuCategory = {
  id: string;
  store_id: string;
  name: string;
  position: number;
};

export type MenuItem = {
  id: string;
  store_id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_popular: boolean;
  is_available: boolean;
  position: number;
};

export const formatBRL = (n: number) =>
  Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const DAYS: { key: keyof WeekHours; label: string }[] = [
  { key: "mon", label: "Segunda" },
  { key: "tue", label: "Terça" },
  { key: "wed", label: "Quarta" },
  { key: "thu", label: "Quinta" },
  { key: "fri", label: "Sexta" },
  { key: "sat", label: "Sábado" },
  { key: "sun", label: "Domingo" },
];
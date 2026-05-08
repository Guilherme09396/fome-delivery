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
  auto_accept: boolean;
  default_prep_minutes: number;
  accepted_payment_methods: string[];
  phone: string | null;
  address: string | null;
  /** Imprimir automaticamente quando aceitar pedido */
  auto_print?: boolean;
  /** Nome da impressora (necessário para o modo "qz") */
  printer_name?: string | null;
  /** "browser" = window.print() 80mm | "qz" = agente local QZ Tray (Elgin USB/rede) */
  printer_mode?: "browser" | "qz";
  /** "fixed" = taxa única; "zones" = calcula por km via geocoding */
  delivery_mode?: "fixed" | "zones";
  geocode_lat?: number | null;
  geocode_lng?: number | null;
};

/** Quão precisa é a localização salva. Adicionado depois — opcional retro-compat. */
export type GeocodeAccuracy = "rooftop" | "street" | "centroid";

export type MenuCategory = {
  id: string;
  store_id: string;
  name: string;
  position: number;
  is_paused?: boolean;
  schedule?: ItemSchedule | null;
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
  promo_price: number | null;
  is_paused: boolean;
  schedule?: ItemSchedule | null;
};

/** Agendamento por dia da semana (0 = domingo … 6 = sábado).
 *  Se enabled = false, o item/categoria está sempre disponível.
 *  windows lista faixas HH:mm para cada dia ativo. */
export type ScheduleWindow = { start: string; end: string };
export type ItemSchedule = {
  enabled: boolean;
  days: Record<0 | 1 | 2 | 3 | 4 | 5 | 6, { active: boolean; windows: ScheduleWindow[] }>;
};

export type ModifierGroup = {
  id: string;
  store_id: string;
  item_id: string;
  name: string;
  min_select: number;
  max_select: number;
  is_required: boolean;
  position: number;
  template_id?: string | null;
};

export type Modifier = {
  id: string;
  group_id: string;
  store_id: string;
  name: string;
  price_delta: number;
  position: number;
  is_available: boolean;
  is_paused: boolean;
};

export type SelectedModifier = {
  group_id: string;
  group_name: string;
  modifier_id: string;
  name: string;
  price_delta: number;
};

/** Template reutilizável de grupo de complementos (biblioteca da loja). */
export type ModifierGroupTemplate = {
  id: string;
  store_id: string;
  name: string;
  min_select: number;
  max_select: number;
  is_required: boolean;
  position: number;
};
export type ModifierTemplate = {
  id: string;
  group_template_id: string;
  store_id: string;
  name: string;
  price_delta: number;
  position: number;
};

export const emptySchedule = (): ItemSchedule => ({
  enabled: false,
  days: {
    0: { active: true, windows: [{ start: "08:00", end: "23:00" }] },
    1: { active: true, windows: [{ start: "08:00", end: "23:00" }] },
    2: { active: true, windows: [{ start: "08:00", end: "23:00" }] },
    3: { active: true, windows: [{ start: "08:00", end: "23:00" }] },
    4: { active: true, windows: [{ start: "08:00", end: "23:00" }] },
    5: { active: true, windows: [{ start: "08:00", end: "23:00" }] },
    6: { active: true, windows: [{ start: "08:00", end: "23:00" }] },
  },
});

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

export type OrderStatus =
  | "pending" | "accepted" | "preparing" | "ready"
  | "picked_up" | "on_the_way" | "delivered" | "canceled" | "rejected";

export type PaymentMethod = "cash" | "pix" | "card_on_delivery" | "online";
export type PaymentStatus = "pending" | "paid" | "refunded" | "failed";

export type Order = {
  id: string;
  code: string;
  store_id: string;
  customer_user_id: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  delivery_complement: string | null;
  delivery_notes: string | null;
  status: OrderStatus;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  change_for: number | null;
  estimated_minutes: number | null;
  accepted_at: string | null;
  ready_at: string | null;
  delivered_at: string | null;
  canceled_at: string | null;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
  rating_done?: boolean;
  distance_km?: number | null;
  geocode_lat?: number | null;
  geocode_lng?: number | null;
  /** "rooftop" | "street" | "centroid" — preenchido quando o cliente faz busca por CEP. */
  geocode_accuracy?: string | null;
  driver_user_id?: string | null;
  picked_up_at?: string | null;
};

export type OrderItemRow = {
  id: string;
  order_id: string;
  item_id: string | null;
  name: string;
  unit_price: number;
  quantity: number;
  notes: string | null;
  modifiers: any;
  line_total: number;
  created_at: string;
};

export type ChatMessage = {
  id: string;
  order_id: string;
  store_id: string;
  sender: "customer" | "store" | "driver" | "system";
  sender_user_id: string | null;
  content: string;
  read_by_customer: boolean;
  read_by_store: boolean;
  created_at: string;
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Aguardando aceite",
  accepted: "Aceito",
  preparing: "Em preparo",
  ready: "Pronto",
  picked_up: "Coletado pelo entregador",
  on_the_way: "Saiu para entrega",
  delivered: "Entregue",
  canceled: "Cancelado",
  rejected: "Recusado",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: "Dinheiro",
  pix: "Pix na entrega",
  card_on_delivery: "Cartão na entrega",
  online: "Online",
};

export const effectivePrice = (it: { price: number; promo_price: number | null }) =>
  it.promo_price && it.promo_price > 0 ? Number(it.promo_price) : Number(it.price);

export type Review = {
  id: string;
  order_id: string;
  store_id: string;
  customer_user_id: string | null;
  customer_name: string;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
};

export type StoreRating = {
  store_id: string;
  total: number;
  average: number;
};
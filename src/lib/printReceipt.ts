import type { Order, OrderItemRow, Store } from "@/types/store";
import { formatBRL, PAYMENT_LABEL, ORDER_STATUS_LABEL } from "@/types/store";

/* ──────────────────────────────────────────────────────────────────────────
 * IMPRESSÃO TÉRMICA 80mm — Elgin (i8 USB / i7 / rede)
 *
 * Estratégia: dois modos selecionáveis na configuração da loja:
 *   1) "browser" — abre janela 80mm e dispara window.print().
 *      Funciona em qualquer impressora instalada no SO (USB ou rede).
 *      Para silenciar o diálogo: rodar Chrome com --kiosk-printing
 *      e definir a Elgin como impressora padrão.
 *
 *   2) "qz"     — usa QZ Tray (https://qz.io). Agente local que aceita
 *      ESC/POS direto. Suporta Elgin USB (driver Windows) e rede (IP).
 *      Loja instala 1x, Lovable carrega o SDK on-demand.
 * ────────────────────────────────────────────────────────────────────────── */

/** Renderiza o ticket como HTML 80mm (≈ 302px @ 96dpi).
 *  Fonte monoespaçada para alinhar colunas como impressora térmica. */
export function renderReceiptHTML(store: Store, order: Order, items: OrderItemRow[]): string {
  const W = "302px"; // 80mm
  const css = `
    @page { size: 80mm auto; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; color: #000; }
    body { width: ${W}; font-family: 'Courier New', ui-monospace, monospace; font-size: 12px; line-height: 1.35; }
    .wrap { padding: 6px 8px 14px; }
    h1 { font-size: 18px; margin: 0 0 2px; text-align: center; letter-spacing: .5px; }
    .muted { color: #444; }
    .center { text-align: center; }
    .right { text-align: right; }
    .row { display: flex; justify-content: space-between; gap: 6px; }
    .sep { border-top: 1px dashed #000; margin: 6px 0; }
    .code { font-size: 28px; font-weight: 700; text-align: center; letter-spacing: 4px; margin: 4px 0 6px; }
    .item { margin: 4px 0; }
    .item .name { font-weight: 700; }
    .mods { padding-left: 10px; font-size: 11px; }
    .obs { background: #000; color: #fff; padding: 4px 6px; margin-top: 4px; font-weight: 700; font-size: 12px; }
    .total { font-size: 14px; font-weight: 700; }
    .grand { font-size: 16px; font-weight: 700; border-top: 1px solid #000; padding-top: 4px; margin-top: 4px; }
    .small { font-size: 10px; }
    @media print { .no-print { display: none } }
  `;

  const itemsHtml = items.map(it => {
    const mods = Array.isArray(it.modifiers) ? it.modifiers : [];
    return `
      <div class="item">
        <div class="row">
          <span class="name">${escape(`${it.quantity}x ${it.name}`)}</span>
          <span>${escape(formatBRL(Number(it.line_total)))}</span>
        </div>
        ${mods.length ? `<div class="mods">${mods.map((m: any) => `+ ${escape(m.name)}${Number(m.price_delta) > 0 ? ` (${formatBRL(Number(m.price_delta))})` : ""}`).join("<br/>")}</div>` : ""}
        ${it.notes ? `<div class="obs">OBS: ${escape(it.notes)}</div>` : ""}
      </div>
    `;
  }).join("");

  const dt = new Date(order.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const isPix = order.payment_method === "pix";
  const isCash = order.payment_method === "cash";

  return `<!doctype html><html><head><meta charset="utf-8"/><title>Pedido #${escape(order.code)}</title><style>${css}</style></head>
  <body><div class="wrap">
    <h1>${escape(store.name)}</h1>
    <div class="center small muted">${escape(store.address ?? "")}</div>
    <div class="center small muted">${escape(store.phone ?? "")}</div>
    <div class="sep"></div>
    <div class="center small">PEDIDO</div>
    <div class="code">#${escape(order.code)}</div>
    <div class="center small">${escape(dt)} • ${escape(ORDER_STATUS_LABEL[order.status])}</div>
    <div class="sep"></div>
    <div><b>Cliente:</b> ${escape(order.customer_name)}</div>
    <div><b>Tel:</b> ${escape(order.customer_phone)}</div>
    <div><b>Endereço:</b> ${escape(order.delivery_address)}${order.delivery_complement ? ` — ${escape(order.delivery_complement)}` : ""}</div>
    ${order.delivery_notes ? `<div class="obs">OBS DA ENTREGA: ${escape(order.delivery_notes)}</div>` : ""}
    <div class="sep"></div>
    ${itemsHtml}
    <div class="sep"></div>
    <div class="row"><span>Subtotal</span><span>${formatBRL(Number(order.subtotal))}</span></div>
    <div class="row"><span>Entrega</span><span>${formatBRL(Number(order.delivery_fee))}</span></div>
    ${Number(order.discount) > 0 ? `<div class="row"><span>Desconto</span><span>-${formatBRL(Number(order.discount))}</span></div>` : ""}
    <div class="row grand"><span>TOTAL</span><span>${formatBRL(Number(order.total))}</span></div>
    <div class="sep"></div>
    <div><b>Pagamento:</b> ${escape(PAYMENT_LABEL[order.payment_method])}</div>
    ${isCash && order.change_for ? `<div><b>Troco para:</b> ${formatBRL(Number(order.change_for))}</div><div><b>Levar troco:</b> ${formatBRL(Number(order.change_for) - Number(order.total))}</div>` : ""}
    ${isPix ? `<div class="small">Confirmar Pix na entrega</div>` : ""}
    <div class="sep"></div>
    <div class="center small muted">Tempo estimado: ${order.estimated_minutes ?? store.default_prep_minutes ?? 30} min</div>
    <div class="center small muted">Obrigado pela preferência!</div>
    <div style="height:18px"></div>
  </div></body></html>`;
}

function escape(s: string | null | undefined) {
  if (s == null) return "";
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

/** Imprime via janela do navegador (80mm). Funciona em qualquer impressora
 *  instalada no sistema. Para silenciar: Chrome com --kiosk-printing. */
export function printViaBrowser(html: string) {
  const w = window.open("", "_blank", "width=380,height=640");
  if (!w) {
    // popup bloqueado: cria iframe escondido e imprime ele
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
    document.body.appendChild(f);
    const doc = f.contentDocument!;
    doc.open(); doc.write(html); doc.close();
    setTimeout(() => {
      f.contentWindow?.focus();
      f.contentWindow?.print();
      setTimeout(() => f.remove(), 2000);
    }, 300);
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.onload = () => {
    setTimeout(() => { w.focus(); w.print(); setTimeout(() => w.close(), 800); }, 200);
  };
}

/** Carrega o SDK do QZ Tray (uma vez) e tenta conectar ao agente local. */
let qzLoaded: Promise<any> | null = null;
function loadQZ(): Promise<any> {
  if ((window as any).qz) return Promise.resolve((window as any).qz);
  if (qzLoaded) return qzLoaded;
  qzLoaded = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/qz-tray@2.2.4/qz-tray.js";
    s.onload = () => {
      const qz = (window as any).qz;
      if (!qz) return reject(new Error("QZ Tray SDK não carregou"));
      // Em produção real, configurar assinatura digital. Para dev, permitimos prompt.
      try { qz.security.setCertificatePromise(() => Promise.resolve("")); } catch {}
      try { qz.security.setSignaturePromise(() => (resolveS: any) => resolveS()); } catch {}
      resolve(qz);
    };
    s.onerror = () => reject(new Error("Falha ao baixar QZ Tray SDK"));
    document.head.appendChild(s);
  });
  return qzLoaded;
}

/** Imprime via QZ Tray. Aceita HTML (renderizado em raster) — funciona com
 *  drivers Windows (Elgin i8 USB) e impressoras de rede configuradas no SO. */
export async function printViaQZ(printerName: string, html: string): Promise<void> {
  const qz = await loadQZ();
  if (!qz.websocket.isActive()) {
    await qz.websocket.connect();
  }
  const config = qz.configs.create(printerName, { scaleContent: true, margins: 0 });
  const data = [{ type: "pixel", format: "html", flavor: "plain", data: html }];
  await qz.print(config, data);
}

/** Lista impressoras instaladas no PC (via agente QZ). Útil para o setup. */
export async function listQZPrinters(): Promise<string[]> {
  const qz = await loadQZ();
  if (!qz.websocket.isActive()) await qz.websocket.connect();
  return qz.printers.find();
}

/** Função única usada pelo app: imprime conforme a config da loja. */
export async function printOrder(store: Store, order: Order, items: OrderItemRow[]): Promise<void> {
  const html = renderReceiptHTML(store, order, items);
  if (store.printer_mode === "qz" && store.printer_name) {
    await printViaQZ(store.printer_name, html);
    return;
  }
  printViaBrowser(html);
}
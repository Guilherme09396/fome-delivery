import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useOrderChat } from "@/hooks/useOrders";
import { toast } from "sonner";

type Props = {
  orderId: string;
  storeId: string;
  sender: "customer" | "store" | "driver";
  senderUserId: string | null;
  className?: string;
  /** Quando true, omite o header próprio (porque o container externo já tem um). */
  embedded?: boolean;
  /** Quando true, ocupa toda a altura do container ao invés de fixar 420px. */
  fillHeight?: boolean;
  /** Filtra mensagens por contraparte. Ex: cliente conversando com loja vê só sender in [customer, store, system]. */
  peer?: "customer" | "store" | "driver";
  title?: string;
};

export default function OrderChat({ orderId, storeId, sender, senderUserId, className, embedded, fillHeight, peer, title }: Props) {
  const { messages } = useOrderChat(orderId);
  const visible = peer
    ? messages.filter(m => m.sender === sender || m.sender === peer || m.sender === "system")
    : messages;
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [visible.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    const { error } = await supabase.from("chat_messages").insert({
      order_id: orderId, store_id: storeId, sender, sender_user_id: senderUserId, content,
    });
    setSending(false);
    if (error) return toast.error(error.message);
    setText("");
  };

  const wrapperClass = embedded
    ? `flex flex-col ${className ?? ""}`
    : `flex flex-col rounded-2xl bg-card border border-border overflow-hidden ${className ?? ""}`;

  return (
    <div className={wrapperClass}>
      {!embedded && (
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <p className="font-semibold text-sm">{title ?? "Conversa"}</p>
          <span className="text-xs text-muted-foreground">{visible.length} msg</span>
        </div>
      )}
      <div className={`${fillHeight ? "flex-1 min-h-0" : "h-[420px]"} overflow-y-auto p-3 space-y-2`}>
        {visible.length === 0 && (
          <p className="text-center text-xs text-muted-foreground py-8">Nenhuma mensagem ainda. Diga olá! 👋</p>
        )}
        {visible.map(m => {
          const mine = m.sender === sender;
          const system = m.sender === "system";
          if (system) return (
            <div key={m.id} className="text-center text-xs text-muted-foreground py-1">{m.content}</div>
          );
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm ${mine ? "bg-gradient-primary text-primary-foreground" : "bg-secondary"}`}>
                {m.content}
                <div className={`text-[10px] mt-0.5 ${mine ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                  {new Date(m.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="p-2 border-t border-border flex gap-2">
        <input value={text} onChange={e => setText(e.target.value)} placeholder="Escreva uma mensagem..."
          className="flex-1 h-11 rounded-full bg-background border border-border px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/60" />
        <button disabled={!text.trim() || sending} className="h-11 w-11 grid place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow disabled:opacity-50">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
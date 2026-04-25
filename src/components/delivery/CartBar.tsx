import { useNavigate } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatBRL } from "@/types/store";

export default function CartBar() {
  const { count, subtotal, storeSlug } = useCart();
  const nav = useNavigate();
  if (count === 0 || !storeSlug) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-4 pointer-events-none">
      <button
        onClick={() => nav(`/loja/${storeSlug}/cart`)}
        className="pointer-events-auto mx-auto flex w-full max-w-xl items-center justify-between gap-3 rounded-full bg-gradient-primary text-primary-foreground px-5 py-4 shadow-glow animate-slide-up transition-transform hover:scale-[1.02] active:scale-[0.98]"
      >
        <span className="flex items-center gap-3 font-semibold">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-background/20 text-sm">{count}</span>
          <ShoppingBag className="h-5 w-5" />
          Ver carrinho
        </span>
        <span className="font-semibold tracking-tight">{formatBRL(subtotal)}</span>
      </button>
    </div>
  );
}

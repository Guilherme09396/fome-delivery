import { X } from "lucide-react";
import StoreReviews from "./StoreReviews";

type Props = {
  open: boolean;
  onClose: () => void;
  storeId: string;
  storeName: string;
};

/** Dialog full-screen em mobile, centralizado em desktop. Lazy: só renderiza
 *  StoreReviews (com fetch) quando aberto. */
export default function StoreReviewsDialog({ open, onClose, storeId, storeName }: Props) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm grid place-items-center sm:p-4 animate-fade-in" onClick={onClose}>
      <div
        className="bg-card border border-border w-full h-full sm:h-auto sm:max-h-[85vh] sm:max-w-2xl sm:rounded-3xl overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-label="Avaliações da loja"
      >
        <header className="sticky top-0 bg-card border-b border-border px-5 py-3 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Avaliações</p>
            <h2 className="font-semibold truncate">{storeName}</h2>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="grid h-9 w-9 place-items-center rounded-full bg-background border border-border hover:border-primary">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">
          <StoreReviews storeId={storeId} />
        </div>
      </div>
    </div>
  );
}
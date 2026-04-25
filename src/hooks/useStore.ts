import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Store, MenuCategory, MenuItem } from "@/types/store";

export function useStoreBySlug(slug: string | undefined) {
  const [store, setStore] = useState<Store | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let cancel = false;
    (async () => {
      setLoading(true);
      const { data: s } = await supabase.from("stores").select("*").eq("slug", slug).maybeSingle();
      if (cancel) return;
      if (!s) { setNotFound(true); setLoading(false); return; }
      setStore(s as unknown as Store);
      const [{ data: cats }, { data: its }] = await Promise.all([
        supabase.from("menu_categories").select("*").eq("store_id", s.id).order("position"),
        supabase.from("menu_items").select("*").eq("store_id", s.id).order("position"),
      ]);
      if (cancel) return;
      setCategories((cats ?? []) as unknown as MenuCategory[]);
      setItems((its ?? []) as unknown as MenuItem[]);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [slug]);

  return { store, categories, items, loading, notFound };
}

export function useActiveStores() {
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("stores").select("*").eq("is_active", true).order("name");
      setStores((data ?? []) as unknown as Store[]);
      setLoading(false);
    })();
  }, []);
  return { stores, loading };
}

export function useMyStores(userId: string | null) {
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const refresh = async () => {
    if (!userId) { setStores([]); setLoading(false); return; }
    setLoading(true);
    const { data: links } = await supabase.from("store_owners").select("store_id").eq("user_id", userId);
    const ids = (links ?? []).map(l => l.store_id);
    if (ids.length === 0) { setStores([]); setLoading(false); return; }
    const { data } = await supabase.from("stores").select("*").in("id", ids).order("name");
    setStores((data ?? []) as unknown as Store[]);
    setLoading(false);
  };
  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, [userId]);
  return { stores, loading, refresh };
}
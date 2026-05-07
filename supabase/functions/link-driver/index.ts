// deno-lint-ignore-file
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

    // Identify caller
    const userClient = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "Não autenticado" }, 401);

    const { store_id, email, name, phone } = await req.json();
    if (!store_id || !email || !name) return json({ error: "Campos obrigatórios: store_id, email, name" }, 400);

    // Verify caller owns the store
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: ownerLink } = await admin.from("store_owners").select("user_id").eq("store_id", store_id).eq("user_id", user.id).maybeSingle();
    if (!ownerLink) {
      const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
      if (!roles) return json({ error: "Você não é dono desta loja" }, 403);
    }

    // Find driver user by email
    const { data: list, error: listErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (listErr) return json({ error: listErr.message }, 500);
    const driverUser = list.users.find(u => (u.email ?? "").toLowerCase() === String(email).toLowerCase());
    if (!driverUser) return json({ error: "Nenhum entregador com esse e-mail. Peça para ele criar conta em /entregador/login primeiro." }, 404);

    const { error: insErr } = await admin.from("store_drivers").upsert({
      store_id, user_id: driverUser.id, name, phone: phone ?? null, is_active: true,
    }, { onConflict: "store_id,user_id" });
    if (insErr) return json({ error: insErr.message }, 500);

    return json({ ok: true, user_id: driverUser.id });
  } catch (e: any) {
    return json({ error: e?.message ?? "Erro" }, 500);
  }
});

function json(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
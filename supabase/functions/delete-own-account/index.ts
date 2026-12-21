import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const allowedOrigins = new Set([
  "https://treniuj.pl",
  "https://www.treniuj.pl",
  "https://po-czenie-z-chatem.pages.dev",
  "https://po-czenie-z-chatem.treniujmarka.workers.dev",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);
function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowed = allowedOrigins.has(origin) || /^https:\/\/[a-z0-9-]+\.po-czenie-z-chatem\.pages\.dev$/.test(origin);
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  if (allowed) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") || "";
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: cors });

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) return new Response(JSON.stringify({ error: "Server configuration error" }), { status: 500, headers: cors });

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: cors });

    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: cors });
    const lastSignIn = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
    if (!Number.isFinite(lastSignIn) || Date.now() - lastSignIn > 10 * 60 * 1000) {
      return new Response(JSON.stringify({ error: "Recent sign-in required" }), { status: 401, headers: cors });
    }

    const body = await req.json().catch(() => ({}));
    if (body.confirm !== "DELETE_MY_ACCOUNT") return new Response(JSON.stringify({ error: "Confirmation required" }), { status: 400, headers: cors });

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: adminRow, error: adminCheckError } = await admin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (adminCheckError) return new Response(JSON.stringify({ error: "Could not verify account permissions" }), { status: 500, headers: cors });
    if (adminRow) return new Response(JSON.stringify({ error: "Administrator accounts must be handled through a separate owner procedure" }), { status: 403, headers: cors });

    const { error: anonymizeError } = await admin.from("purchases").update({ user_id: null }).eq("user_id", user.id);
    if (anonymizeError) return new Response(JSON.stringify({ error: "Could not anonymize purchase records" }), { status: 500, headers: cors });

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) return new Response(JSON.stringify({ error: "Could not delete account" }), { status: 500, headers: cors });

    return new Response(JSON.stringify({ success: true }), { status: 200, headers: cors });
  } catch {
    return new Response(JSON.stringify({ error: "Unexpected server error" }), { status: 500, headers: cors });
  }
});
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
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: cors });
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const token = Deno.env.get("ECOMFLY_API_TOKEN");
  const product = Deno.env.get("ECOMFLY_PRODUCT_SLUG");
  if (!url || !anon || !service || !token || !product) {
    return new Response(JSON.stringify({ error: "Payment integration is not configured" }), { status: 503, headers: cors });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: cors });
  const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user?.email) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: cors });

  const apiUrl = new URL("https://www.ecomfly.shop/api/v1/access");
  apiUrl.searchParams.set("email", user.email);
  apiUrl.searchParams.set("product", product);
  let remote: Response;
  try {
    remote = await fetch(apiUrl, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
  } catch {
    return new Response(JSON.stringify({ error: "Payment provider unavailable" }), { status: 502, headers: cors });
  }
  if (!remote.ok) return new Response(JSON.stringify({ error: "Could not verify purchase" }), { status: 502, headers: cors });
  let accessData: any;
  try { accessData = await remote.json(); } catch { return new Response(JSON.stringify({ error: "Invalid payment provider response" }), { status: 502, headers: cors }); }
  const admin = createClient(url, service, { auth: { persistSession: false } });

  if (accessData.access === true) {
    const item = (Array.isArray(accessData.products) ? accessData.products : []).find((p: any) => p.checkout_slug === product);
    if (!item?.since || Number.isNaN(Date.parse(item.since))) {
      return new Response(JSON.stringify({ error: "Purchase date missing from provider response" }), { status: 502, headers: cors });
    }
    const starts = new Date(item.since);
    const ends = new Date(starts.getTime() + 365 * 24 * 60 * 60 * 1000);
    if (ends <= new Date()) {
      const { error } = await admin.from("access_periods").delete().eq("user_id", user.id).eq("source", "ecomfly");
      if (error) return new Response(JSON.stringify({ error: "Could not update expired access" }), { status: 500, headers: cors });
      return new Response(JSON.stringify({ access: false, expired: true }), { headers: cors });
    }
    // A genuinely newer Ecomfly purchase supersedes an older manual admin override.
    const { data: override } = await admin.from("access_periods").select("id,starts_at")
      .eq("user_id", user.id).eq("source", "admin_override").maybeSingle();
    if (override && starts.getTime() > Date.parse(override.starts_at)) {
      const { error: clearOverrideError } = await admin.from("access_periods").delete().eq("id", override.id);
      if (clearOverrideError) return new Response(JSON.stringify({ error: "Could not apply newer purchase access" }), { status: 500, headers: cors });
    }
    const externalRef = [product, user.email.toLowerCase(), starts.toISOString()].join(":");
    const { error } = await admin.from("access_periods").upsert({
      user_id: user.id, starts_at: starts.toISOString(), ends_at: ends.toISOString(),
      source: "ecomfly", external_ref: externalRef,
    }, { onConflict: "source,external_ref" });
    if (error) return new Response(JSON.stringify({ error: "Could not save access" }), { status: 500, headers: cors });
    return new Response(JSON.stringify({ access: true, ends_at: ends.toISOString() }), { headers: cors });
  }

  const { error: revokeError } = await admin.from("access_periods").delete().eq("user_id", user.id).eq("source", "ecomfly");
  if (revokeError) return new Response(JSON.stringify({ error: "Could not update access" }), { status: 500, headers: cors });
  return new Response(JSON.stringify({ access: false }), { headers: cors });
});
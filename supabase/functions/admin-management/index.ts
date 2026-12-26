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
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: cors });
  const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: cors });
  const lastSignIn = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
  if (!Number.isFinite(lastSignIn) || Date.now() - lastSignIn > 15 * 60 * 1000) {
    return new Response(JSON.stringify({ error: "Recent sign-in required" }), { status: 401, headers: cors });
  }
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: adminRow, error: adminError } = await admin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (adminError || !adminRow) return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: cors });
  const body = await req.json().catch(() => ({}));

  if (body.action === "list_users") {
    const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) return new Response(JSON.stringify({ error: "Could not list users" }), { status: 500, headers: cors });
    const ids = data.users.map((u) => u.id);
    if (!ids.length) return new Response(JSON.stringify({ users: [] }), { headers: cors });
    const [{ data: profiles, error: profileError }, { data: periods, error: periodsError }, { data: purchases, error: purchasesError }, { data: admins, error: adminsError }] = await Promise.all([
      admin.from("profiles").select("id,nickname,created_at").in("id", ids),
      admin.from("access_periods").select("user_id,starts_at,ends_at,source").in("user_id", ids).order("ends_at", { ascending: false }),
      admin.from("purchases").select("user_id,provider,amount_pln,status,created_at").in("user_id", ids).order("created_at", { ascending: false }).limit(500),
      admin.from("admins").select("user_id").in("user_id", ids),
    ]);
    if (profileError || periodsError || purchasesError || adminsError) return new Response(JSON.stringify({ error: "Could not load user records" }), { status: 500, headers: cors });
    const result = data.users.map((u) => ({
      id: u.id, email: u.email || "", nickname: profiles?.find((p) => p.id === u.id)?.nickname || "",
      created_at: u.created_at, last_sign_in_at: u.last_sign_in_at || null,
      days_since_activity: Math.floor(Math.max(0, Date.now() - Date.parse(u.last_sign_in_at || u.created_at)) / 86400000),
      is_active_account: Math.floor(Math.max(0, Date.now() - Date.parse(u.last_sign_in_at || u.created_at)) / 86400000) < 30,
      is_admin: (admins || []).some((a) => a.user_id === u.id),
      access: (periods || []).filter((p) => p.user_id === u.id).map((p) => ({ starts_at: p.starts_at, ends_at: p.ends_at, source: p.source })),
      purchases: (purchases || []).filter((p) => p.user_id === u.id),
    }));
    return new Response(JSON.stringify({ users: result }), { headers: cors });
  }

  if (body.action === "grant_access" && typeof body.user_id === "string") {
    const { data: target, error: targetError } = await admin.auth.admin.getUserById(body.user_id);
    if (targetError || !target?.user) return new Response(JSON.stringify({ error: "User not found" }), { status: 404, headers: cors });
    const { data: periods, error: periodsError } = await admin.from("access_periods")
      .select("starts_at,ends_at,source").eq("user_id", body.user_id);
    if (periodsError) return new Response(JSON.stringify({ error: "Could not check current access" }), { status: 500, headers: cors });
    const latestRevocation = (periods || [])
      .filter((period: any) => period.source === "revoked")
      .map((period: any) => Date.parse(period.ends_at))
      .filter(Number.isFinite)
      .reduce((latest: number, value: number) => Math.max(latest, value), 0);
    const validPeriods = (periods || []).filter((period: any) =>
      period.source !== "revoked" && period.source !== "admin_override" &&
      Date.parse(period.starts_at) > latestRevocation && Date.parse(period.ends_at) > Date.now()
    );
    const latestValidEnd = validPeriods
      .map((period: any) => Date.parse(period.ends_at))
      .filter(Number.isFinite)
      .reduce((latest: number, value: number) => Math.max(latest, value), Date.now());
    const starts = new Date(latestValidEnd);
    const ends = new Date(starts.getTime() + 365 * 24 * 60 * 60 * 1000);
    const { error } = await admin.from("access_periods").insert({ user_id: body.user_id, starts_at: starts.toISOString(), ends_at: ends.toISOString(), source: "manual" });
    if (error) return new Response(JSON.stringify({ error: "Could not grant access" }), { status: 500, headers: cors });
    // A deliberate admin grant clears the persistent revocation marker only after the new period is saved.
    const { error: clearOverrideError } = await admin.from("access_periods").delete().eq("user_id", body.user_id).eq("source", "admin_override");
    if (clearOverrideError) return new Response(JSON.stringify({ error: "Access was saved but the previous revocation marker could not be cleared" }), { status: 500, headers: cors });
    return new Response(JSON.stringify({ success: true, ends_at: ends.toISOString() }), { headers: cors });
  }


  if (body.action === "edit_access" && typeof body.user_id === "string") {
    const { data: target, error: targetError } = await admin.auth.admin.getUserById(body.user_id);
    if (targetError || !target?.user) return new Response(JSON.stringify({ error: "User not found" }), { status: 404, headers: cors });
    if (body.user_id === user.id) return new Response(JSON.stringify({ error: "Cannot edit your own administrator access" }), { status: 400, headers: cors });
    const { data: targetAdmin, error: targetAdminError } = await admin.from("admins").select("user_id").eq("user_id", body.user_id).maybeSingle();
    if (targetAdminError) return new Response(JSON.stringify({ error: "Could not verify target account" }), { status: 500, headers: cors });
    if (targetAdmin) return new Response(JSON.stringify({ error: "Administrator accounts are protected" }), { status: 403, headers: cors });

    const now = new Date();
    const { data: periods, error: periodsError } = await admin.from("access_periods")
      .select("starts_at,ends_at,source").eq("user_id", body.user_id);
    if (periodsError) return new Response(JSON.stringify({ error: "Could not read access periods" }), { status: 500, headers: cors });
    const currentOverride = (periods || []).find((p: any) => p.source === "admin_override");
    let startsAt = now;
    let endsAt: Date;
    if (body.mode === "date") {
      const parsed = typeof body.ends_at === "string" ? Date.parse(body.ends_at) : NaN;
      if (!Number.isFinite(parsed)) return new Response(JSON.stringify({ error: "Invalid expiry date" }), { status: 400, headers: cors });
      endsAt = new Date(parsed);
    } else if (body.mode === "extend") {
      const days = Number(body.days);
      if (!Number.isInteger(days) || days < 1 || days > 3650) return new Response(JSON.stringify({ error: "Extension must be between 1 and 3650 days" }), { status: 400, headers: cors });
      const latestEnd = (periods || []).filter((p: any) => p.source !== "admin_override")
        .map((p: any) => Date.parse(p.ends_at)).filter(Number.isFinite).reduce((max: number, value: number) => Math.max(max, value), now.getTime());
      const overrideEnd = currentOverride ? Date.parse(currentOverride.ends_at) : NaN;
      startsAt = new Date(Math.max(now.getTime(), Number.isFinite(overrideEnd) ? overrideEnd : 0, latestEnd));
      endsAt = new Date(startsAt.getTime() + days * 86400000);
    } else {
      return new Response(JSON.stringify({ error: "Unknown access edit mode" }), { status: 400, headers: cors });
    }
    const { error: deleteError } = await admin.from("access_periods").delete().eq("user_id", body.user_id).eq("source", "admin_override");
    if (deleteError) return new Response(JSON.stringify({ error: "Could not replace manual access override" }), { status: 500, headers: cors });
    const { error: insertError } = await admin.from("access_periods").insert({
      user_id: body.user_id, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(),
      source: "admin_override", external_ref: "admin:" + user.id + ":" + now.getTime(),
    });
    if (insertError) return new Response(JSON.stringify({ error: "Could not save manual access override" }), { status: 500, headers: cors });
    return new Response(JSON.stringify({ success: true, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() }), { headers: cors });
  }

  if (body.action === "revoke_access" && typeof body.user_id === "string") {
    if (body.user_id === user.id) return new Response(JSON.stringify({ error: "Cannot revoke your own account access" }), { status: 400, headers: cors });
    const { data: target, error: targetError } = await admin.auth.admin.getUserById(body.user_id);
    if (targetError || !target?.user) return new Response(JSON.stringify({ error: "User not found" }), { status: 404, headers: cors });
    const { data: targetAdmin, error: targetAdminError } = await admin.from("admins").select("user_id").eq("user_id", body.user_id).maybeSingle();
    if (targetAdminError) return new Response(JSON.stringify({ error: "Could not verify target account" }), { status: 500, headers: cors });
    if (targetAdmin) return new Response(JSON.stringify({ error: "Administrator accounts are protected" }), { status: 403, headers: cors });
    const nowDate = new Date();
    const now = nowDate.toISOString();
    const { error: clearOverrideError } = await admin.from("access_periods").delete().eq("user_id", body.user_id).eq("source", "admin_override");
    if (clearOverrideError) return new Response(JSON.stringify({ error: "Could not clear previous access override" }), { status: 500, headers: cors });
    const { error: overrideError } = await admin.from("access_periods").insert({
      user_id: body.user_id, starts_at: now, ends_at: now, source: "admin_override",
      external_ref: "admin-revoke:" + user.id + ":" + nowDate.getTime(),
    });
    if (overrideError) return new Response(JSON.stringify({ error: "Could not save access revocation" }), { status: 500, headers: cors });
    const { data: revoked, error } = await admin.from("access_periods")
      .update({ ends_at: now, source: "revoked" })
      .eq("user_id", body.user_id)
      .gt("ends_at", now)
      .select("id");
    if (error) return new Response(JSON.stringify({ error: "Could not revoke access" }), { status: 500, headers: cors });
    return new Response(JSON.stringify({ success: true, revoked_periods: revoked?.length || 0 }), { headers: cors });
  }

  if (body.action === "delete_user" && typeof body.user_id === "string") {
    if (body.user_id === user.id) return new Response(JSON.stringify({ error: "Cannot delete your own account" }), { status: 400, headers: cors });
    const { data: target, error: targetError } = await admin.auth.admin.getUserById(body.user_id);
    if (targetError || !target?.user) return new Response(JSON.stringify({ error: "User not found" }), { status: 404, headers: cors });
    const { data: targetAdmin, error: targetAdminError } = await admin.from("admins").select("user_id").eq("user_id", body.user_id).maybeSingle();
    if (targetAdminError) return new Response(JSON.stringify({ error: "Could not verify target account" }), { status: 500, headers: cors });
    if (targetAdmin) return new Response(JSON.stringify({ error: "Administrator accounts are protected" }), { status: 403, headers: cors });
    // Keep transaction records for accounting, but detach them from the deleted account.
    const { error: purchasesError } = await admin.from("purchases").update({ user_id: null }).eq("user_id", body.user_id);
    if (purchasesError) return new Response(JSON.stringify({ error: "Could not preserve transaction records" }), { status: 500, headers: cors });
    const { error } = await admin.auth.admin.deleteUser(body.user_id, false);
    if (error) return new Response(JSON.stringify({ error: "Could not delete user account: " + error.message }), { status: 500, headers: cors });
    return new Response(JSON.stringify({ success: true }), { headers: cors });
  }

  return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400, headers: cors });
});
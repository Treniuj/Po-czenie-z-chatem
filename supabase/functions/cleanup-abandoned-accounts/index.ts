import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" }
    });
  }

  const internalToken = req.headers.get("x-treniuj-cleanup-token");
  if (!internalToken) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) {
      return new Response(JSON.stringify({ error: "Server configuration error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { data: authorized, error: authorizationError } = await admin.rpc(
      "verify_cleanup_token",
      { p_token: internalToken }
    );

    if (authorizationError || authorized !== true) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }

    const { data: candidates, error: candidateError } =
      await admin.rpc("get_accounts_for_auto_cleanup");

    if (candidateError) throw candidateError;

    let deletedCount = 0;
    let failedCount = 0;

    for (const candidate of (candidates ?? [])) {
      const { error } = await admin.auth.admin.deleteUser(candidate.user_id);
      if (error) failedCount += 1;
      else deletedCount += 1;
    }

    return new Response(JSON.stringify({
      success: failedCount === 0,
      checked: (candidates ?? []).length,
      deleted_count: deletedCount,
      failed_count: failedCount
    }), {
      status: failedCount === 0 ? 200 : 207,
      headers: { "Content-Type": "application/json" }
    });
  } catch {
    return new Response(JSON.stringify({ error: "Cleanup failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
});

import { createClient } from "npm:@supabase/supabase-js@2";

type AnnouncementWebhook = {
  type?: string;
  table?: string;
  schema?: string;
  record?: {
    title?: unknown;
    message?: unknown;
    is_emergency?: unknown;
  } | null;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Content-Type": "application/json",
};

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") return respond(405, { error: "Method not allowed." });

  const webhookSecret = Deno.env.get("ANNOUNCEMENT_WEBHOOK_SECRET");
  if (!webhookSecret) return respond(500, { error: "Announcement webhook secret is not configured." });
  if (request.headers.get("authorization") !== `Bearer ${webhookSecret}`) {
    return respond(401, { error: "Unauthorized." });
  }

  let event: AnnouncementWebhook;
  try {
    event = await request.json();
  } catch {
    return respond(400, { error: "Request body must be valid JSON." });
  }
  if (event.type !== "INSERT" || event.schema !== "public" || event.table !== "announcements") {
    return respond(400, { error: "Only announcement insert events are accepted." });
  }

  const title = event.record?.title;
  const message = event.record?.message;
  const isEmergency = event.record?.is_emergency === true;
  if (typeof title !== "string" || typeof message !== "string") {
    return respond(400, { error: "Announcement title and message are required." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return respond(500, { error: "Supabase server credentials are not configured." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: tokenRows, error: tokenError } = await admin
    .from("push_tokens")
    .select("token");
  if (tokenError) return respond(500, { error: tokenError.message });
  if (!tokenRows?.length) return respond(200, { sent: 0 });

  const pushTitle = isEmergency ? `🚨 EMERGENCY: ${title}` : title;
  const notifications = tokenRows.map(({ token }) => ({
    to: token,
    sound: "default",
    title: pushTitle,
    body: message,
    channelId: isEmergency ? "emergency-alerts" : "standard-alerts",
    priority: isEmergency ? "max" : "high",
    ...(isEmergency ? { sticky: true } : {}),
  }));

  const failures: Array<{ message?: string; details?: unknown }> = [];
  for (let offset = 0; offset < notifications.length; offset += 100) {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(notifications.slice(offset, offset + 100)),
    });
    if (!response.ok) {
      const body = await response.text();
      return respond(502, { error: `Expo push service returned HTTP ${response.status}: ${body}` });
    }

    const result = await response.json() as { data?: Array<{ status?: string; message?: string; details?: unknown }> };
    for (const ticket of result.data ?? []) {
      if (ticket.status === "error") failures.push({ message: ticket.message, details: ticket.details });
    }
  }

  if (failures.length > 0) {
    return respond(502, {
      sent: notifications.length - failures.length,
      failed: failures.length,
      failures,
    });
  }
  return respond(200, { sent: notifications.length, failed: 0 });
});

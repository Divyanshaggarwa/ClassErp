// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4'

serve(async (req) => {
  try {
    const payload = await req.json()
    const announcement = payload.record
    if (!announcement) return new Response("No record", { status: 400 })

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // Fetch all tokens from the database
    const { data: tokens } = await supabase.from('push_tokens').select('token')
    if (!tokens || tokens.length === 0) return new Response("No tokens", { status: 200 })

    // Format the messages for Expo
    const messages = tokens.map((t) => ({
      to: t.token,
      title: announcement.is_emergency ? `🚨 EMERGENCY: ${announcement.title}` : announcement.title,
      body: announcement.message,
      data: { url: "/student/announcements" },
      channelId: announcement.is_emergency ? "emergency-alerts" : "standard-alerts",
      priority: "max", 
      sound: "default",
      sticky: announcement.is_emergency
    }))

    // Send to Expo Push API
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(messages)
    })
    
    return new Response("Sent", { status: 200 })
  } catch (error) {
    return new Response(error.message, { status: 500 })
  }
})
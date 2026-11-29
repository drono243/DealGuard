// src/server/supabaseAdmin.ts
import { createClient } from "@supabase/supabase-js";
function sanitizeSupabaseUrl(url) {
  if (!url) return "";
  let cleaned = url.trim();
  cleaned = cleaned.replace(/^(?:VITE_)?SUPABASE_URL\s*=\s*/i, "").trim();
  cleaned = cleaned.replace(/^["']+|["']+$/g, "").trim();
  cleaned = cleaned.replace(/\/+$/, "");
  cleaned = cleaned.replace(/\/rest\/v1\/?$/, "");
  cleaned = cleaned.replace(/\/auth\/v1\/?$/, "");
  return cleaned.replace(/\/+$/, "");
}
var rawSupabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
var supabaseUrl = sanitizeSupabaseUrl(rawSupabaseUrl);
var supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "";
var isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseServiceRoleKey && supabaseUrl !== "https://your-project-id.supabase.co"
);
var supabaseAdmin = isSupabaseConfigured ? createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
}) : createClient("https://placeholder.supabase.co", "placeholder-key", {
  auth: {
    persistSession: false
  }
});
async function authenticateRequest(rawAuthHeader) {
  const headerValue = Array.isArray(rawAuthHeader) ? rawAuthHeader[0] : rawAuthHeader;
  if (!headerValue || typeof headerValue !== "string") {
    return null;
  }
  const match = headerValue.trim().match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return null;
  }
  const token = match[1].trim();
  if (!token) return null;
  if (isSupabaseConfigured) {
    if (token.startsWith("demo-token-")) {
      return null;
    }
    try {
      const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
      if (error || !user) {
        return null;
      }
      return user;
    } catch (err) {
      console.error("Error authenticating request token:", err);
      return null;
    }
  }
  if (!isSupabaseConfigured && token.startsWith("demo-token-")) {
    const rawUserId = token.replace("demo-token-", "").trim();
    if (/^[a-zA-Z0-9_-]{1,64}$/.test(rawUserId)) {
      return {
        id: rawUserId,
        email: `${rawUserId}@dealguard.local`,
        user_metadata: { full_name: "Creator" }
      };
    }
  }
  return null;
}

export {
  sanitizeSupabaseUrl,
  isSupabaseConfigured,
  supabaseAdmin,
  authenticateRequest
};

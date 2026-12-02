// Every book/loan request goes Browser -> Django (never straight to Supabase).
import { supabase } from "./supabase";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function api(path, options = {}) {
  // Get the Supabase access token and send it to Django
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;

  const res = await fetch(API_URL + path, { ...options, headers });

  if (res.status === 204) return null; // e.g. delete worked, no body
  const body = await res.json().catch(() => ({}));

  // Show the API's own error message, e.g. the 4th-loan message
  if (!res.ok) throw new Error(body.error || body.detail || "Request failed (" + res.status + ")");
  return body;
}

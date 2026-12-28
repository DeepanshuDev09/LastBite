import { isSupabaseConfigured, supabase } from "./supabase.js";

function requireSupabase() {
  if (!isSupabaseConfigured) throw new Error("Configure Supabase to load dashboard metrics.");
  return supabase;
}

async function getMetrics(rpcName, message) {
  const client = requireSupabase();
  const { data, error } = await client.rpc(rpcName);
  if (error) throw new Error(`${message}: ${error.message}`);
  const metrics = Array.isArray(data) ? data[0] : data;
  if (!metrics) throw new Error(`${message}: the database returned no metrics.`);
  return metrics;
}

export function getCustomerDashboardMetrics() {
  return getMetrics("get_customer_dashboard_metrics", "Could not load your customer dashboard");
}

export function getSellerDashboardMetrics() {
  return getMetrics("get_seller_dashboard_metrics", "Could not load your seller dashboard");
}

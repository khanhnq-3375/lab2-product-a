import { one, recordId, route, rows } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(async ({ id }) => {
  const tradeId = recordId(id);
  const trade = await one(db().from("v_trades").select("*").eq("id", tradeId).maybeSingle());
  const [deliveries, corrections, history, evaluations] = await Promise.all([
    rows(
      db().from("deliveries")
        .select("*, recorder:profiles!deliveries_recorded_by_fkey(display_name), confirmer:profiles!deliveries_exception_confirmed_by_fkey(display_name)")
        .eq("trade_id", tradeId).order("id"),
    ),
    rows(db().from("v_corrections").select("*").eq("trade_id", tradeId).order("id")),
    rows(db().from("audit_logs").select("*").eq("trade_code", trade.code).order("id", { ascending: false }).limit(100)),
    rows(db().from("lot_evaluations").select("*, profiles(display_name)").eq("lot_id", trade.lot_id).order("id", { ascending: false }).limit(1)),
  ]);
  return { trade, deliveries, corrections, history, evaluation: evaluations[0] ?? null };
}, { roles: viewers("SCR-18", "SCR-32") });

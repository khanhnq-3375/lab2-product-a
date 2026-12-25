import { one, recordId, route, rows } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(
  async ({ id }) => {
    const tradeId = recordId(id);
    const [trade, deliveries] = await Promise.all([
      one(
        db().from("v_trades")
          .select("id, code, buyer_name, item_name, unit, effective_qty, delivered_qty, remaining_qty, delivery_status")
          .eq("id", tradeId).maybeSingle(),
      ),
      rows(
        db().from("deliveries")
          .select("*, recorder:profiles!deliveries_recorded_by_fkey(display_name), confirmer:profiles!deliveries_exception_confirmed_by_fkey(display_name)")
          .eq("trade_id", tradeId).order("id"),
      ),
    ]);
    return { trade, deliveries };
  },
  { roles: viewers("SCR-23") },
);

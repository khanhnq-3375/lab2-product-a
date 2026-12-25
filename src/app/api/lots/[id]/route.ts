import { one, recordId, route, rows } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(async ({ id }) => {
  const lotId = recordId(id);
  const lot = await one(db().from("v_lots").select("*").eq("id", lotId).maybeSingle());
  const [evaluations, movements, trades] = await Promise.all([
    rows(db().from("lot_evaluations").select("*, profiles(display_name)").eq("lot_id", lotId).order("id", { ascending: false })),
    rows(db().from("lot_movements").select("*, profiles(display_name), trades(id, code)").eq("lot_id", lotId).order("id")),
    rows(db().from("v_trades").select("id, code, kind, buyer_name, effective_qty, effective_amount, status").eq("lot_id", lotId).order("id")),
  ]);
  return { lot, evaluations, movements, trades };
}, { roles: viewers("SCR-12", "SCR-13") });

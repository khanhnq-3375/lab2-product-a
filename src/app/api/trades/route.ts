import { currentDate, date, int, route, rows, run, text } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(async ({ query }) => {
  const code = text(query.get("code")).toUpperCase();
  const businessDate = date(query.get("date")) ?? (await currentDate());
  const base = db().from("v_trades").select("*");
  const filtered = code ? base.eq("code", code) : base.eq("business_date", businessDate);
  return { business_date: businessDate, trades: await rows(filtered.order("code").limit(1000)) };
}, { roles: viewers("SCR-16") });

export const POST = route(({ user, body }) => {
  const at = text(body.seri_time);
  return run("confirm_trade", {
    p_actor: user.id, p_kind: text(body.kind), p_lot: int(body.lot_id), p_buyer: int(body.buyer_id),
    p_qty: int(body.qty), p_unit_price: int(body.unit_price),
    p_seri_result_at: /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(at) && date(at.slice(0, 10)) ? `${at}:00+09:00` : null,
    p_seri_confirmer: text(body.seri_confirmer),
  });
});

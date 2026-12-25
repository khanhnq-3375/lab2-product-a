import { currentDate, date, int, route, rows, run, text } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(async ({ query }) => {
  const businessDate = date(query.get("date")) ?? (await currentDate());
  const lots = await rows(db().from("v_lots").select("*").eq("business_date", businessDate).order("code").limit(1000));
  return { business_date: businessDate, lots };
}, { roles: viewers("SCR-10") });

export const POST = route(({ user, body }) =>
  run("create_lot", {
    p_actor: user.id, p_shipper: text(body.shipper_name), p_wholesaler: int(body.wholesaler_id),
    p_item: text(body.item_code), p_qty: int(body.qty), p_evidence: text(body.evidence_ref),
  }),
);

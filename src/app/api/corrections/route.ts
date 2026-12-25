import { int, route, rows, run, text } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(
  () => rows(db().from("v_corrections").select("*").order("id", { ascending: false }).limit(300)),
  { roles: viewers("SCR-31") },
);

export const POST = route(({ user, body }) =>
  run("submit_correction", {
    p_actor: user.id, p_trade: int(body.trade_id), p_kind: text(body.kind), p_qty: int(body.qty),
    p_unit_price: int(body.unit_price), p_reason: text(body.reason), p_evidence: text(body.evidence_ref),
    p_request: int(body.request_id),
  }),
);

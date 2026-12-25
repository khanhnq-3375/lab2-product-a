import { date, route, rows, text } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(
  ({ query }) => {
    let q = db().from("audit_logs").select("*");
    const trade = text(query.get("trade_code")).toUpperCase();
    const participant = text(query.get("participant_code")).toUpperCase();
    const action = text(query.get("action"));
    const day = date(query.get("date"));
    if (trade) q = q.eq("trade_code", trade);
    if (participant) q = q.eq("participant_code", participant);
    if (action) q = q.eq("action", action);
    if (day) q = q.eq("business_date", day);
    if (query.get("result") === "denied") q = q.eq("succeeded", false);
    return rows(q.order("id", { ascending: false }).limit(200));
  },
  { roles: viewers("SCR-45") },
);

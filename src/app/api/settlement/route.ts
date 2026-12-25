import { count, currentDate, date, route, rows } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(async ({ query }) => {
  const today = await currentDate();
  const businessDate = date(query.get("date")) ?? today;
  const [sheet, adjustments, days, pending_corrections] = await Promise.all([
    rows(db().rpc("reconciliation", { p_date: businessDate })),
    rows(
      db().from("trade_adjustments").select("*, trades(id, code, business_date), correction_requests(id, code, reason)")
        .eq("business_date", businessDate).order("id"),
    ),
    rows(
      db().from("business_days").select("business_date, status, closed_at, profiles(display_name)")
        .neq("status", "scheduled").order("business_date", { ascending: false }).limit(60),
    ),
    count(
      db().from("correction_requests").select("*", { count: "exact", head: true }).in("status", ["申請中", "追加情報要求"]),
    ),
  ]);
  return { business_date: businessDate, current_date: today, sheet, adjustments, days, pending_corrections };
}, { roles: viewers("SCR-25", "SCR-26") });

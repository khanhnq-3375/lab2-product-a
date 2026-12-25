import { currentDate, route, rows } from "@/lib/api";
import { db } from "@/lib/supabase";

export const GET = route(async () => {
  const today = await currentDate();
  const [lots, trades, backlog, corrections, expiring] = await Promise.all([
    rows(db().from("v_lots").select("status").eq("business_date", today)),
    rows(db().from("v_trades").select("kind, status, effective_amount, delivery_status").eq("business_date", today)),
    rows(
      db().from("v_trades")
        .select("id, code, business_date, buyer_name, item_name, unit, remaining_qty, delivery_status")
        .in("delivery_status", ["待機中", "引渡し中", "例外"])
        .order("business_date").order("id").limit(200),
    ),
    rows(db().from("v_corrections").select("id, code, trade_code, status").in("status", ["申請中", "追加情報要求"]).order("id")),
    rows(db().from("v_participants").select("id, code, name, basis, valid_to, days_left").lte("days_left", 30).order("days_left")),
  ]);
  return { business_date: today, lots, trades, backlog, corrections, expiring };
});

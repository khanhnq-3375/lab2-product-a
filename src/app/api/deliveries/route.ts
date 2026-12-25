import { oneOf, route, rows } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

const STATUSES = ["待機中", "引渡し中", "例外", "完了"] as const;

export const GET = route(({ query }) => {
  const status = oneOf(query.get("status"), STATUSES);
  return rows(
    db().from("v_trades").select("id, code, business_date, buyer_name, item_name, unit, effective_qty, delivered_qty, remaining_qty, delivery_status")
      .in("delivery_status", status ? [status] : ["待機中", "引渡し中", "例外"])
      .order("business_date", { ascending: status !== "完了" }).order("code").limit(300),
  );
}, { roles: viewers("SCR-22") });

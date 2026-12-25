import { oneOf, route, rows } from "@/lib/api";
import { db } from "@/lib/supabase";

const STATUSES = ["待機中", "引渡し中", "例外", "完了"] as const;

export const GET = route(({ query }) => {
  const status = oneOf(query.get("status"), STATUSES);
  return rows(
    db().from("v_trades").select("*")
      .in("delivery_status", status ? [status] : ["待機中", "引渡し中", "例外"])
      .order("business_date", { ascending: status !== "完了" }).order("code").limit(300),
  );
});

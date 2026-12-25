import { currentDate, route, rows } from "@/lib/api";
import { hasRole } from "@/lib/roles";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

type Trade = { kind: string; status: string; effective_amount: number };

const summary = (trades: Trade[], kind: string, showAmount: boolean) => {
  const list = trades.filter((t) => t.kind === kind && t.status === "確定");
  return { count: list.length, amount: showAmount ? list.reduce((sum, t) => sum + t.effective_amount, 0) : null };
};

/** Everyone gets the counts. Amounts and detail tables are null for roles that may not see them. */
export const GET = route(async ({ user }) => {
  const today = await currentDate();
  const [lots, trades, backlog, corrections, expiring] = await Promise.all([
    rows(db().from("v_lots").select("status").eq("business_date", today)),
    rows(db().from("v_trades").select("kind, status, effective_amount").eq("business_date", today)),
    rows(
      db().from("v_trades")
        .select("id, code, business_date, buyer_name, item_name, unit, remaining_qty, delivery_status")
        .in("delivery_status", ["待機中", "引渡し中", "例外"])
        .order("business_date").order("id").limit(200),
    ),
    rows(db().from("v_corrections").select("id, code, trade_code, status").in("status", ["申請中", "追加情報要求"]).order("id")),
    rows(db().from("v_participants").select("id, code, name, basis, valid_to, days_left").lte("days_left", 30).order("days_left")),
  ]);
  const showAmount = hasRole(user, "ROLE-TRADE", "ROLE-SETTLEMENT");
  return {
    business_date: today,
    lots: { count: lots.length, waiting: lots.filter((l) => l.status === "受付").length },
    aitai: summary(trades, "相対", showAmount),
    seri: summary(trades, "せり", showAmount),
    deliveries: { count: backlog.length, exceptions: backlog.filter((t) => t.delivery_status === "例外").length },
    backlog: hasRole(user, ...viewers("SCR-22")) ? backlog.slice(0, 10) : null,
    corrections: hasRole(user, ...viewers("SCR-31")) ? corrections : null,
    expiring: hasRole(user, ...viewers("SCR-09")) ? expiring : null,
  };
});

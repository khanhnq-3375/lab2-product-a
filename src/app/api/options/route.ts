import { currentDate, route, rows } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(async () => {
  const [business_date, items, participants, lots] = await Promise.all([
    currentDate(),
    rows(db().from("items").select("code, name, unit").eq("active", true).order("code")),
    rows(db().from("v_participants").select("id, code, name, kind, basis, valid_to, qualification_error").order("code")),
    rows(
      db().from("v_lots")
        .select("id, code, business_date, item_name, unit, available_qty, evaluation_result, status")
        .gt("available_qty", 0).order("business_date", { ascending: false }).order("code").limit(300),
    ),
  ]);
  return { business_date, items, participants, lots };
}, { roles: viewers("SCR-11", "SCR-17", "SCR-20") });

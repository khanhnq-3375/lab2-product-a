import { currentDate, route, rows } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(async () => {
  const [business_date, items, wholesalers] = await Promise.all([
    currentDate(),
    rows(db().from("items").select("code, name, unit").eq("active", true).order("code")),
    rows(db().from("v_participants").select("id, name").eq("kind", "卸売業者").order("code")),
  ]);
  return { business_date, items, wholesalers };
}, { roles: viewers("SCR-11") });

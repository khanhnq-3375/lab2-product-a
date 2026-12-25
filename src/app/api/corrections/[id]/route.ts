import { one, recordId, route, rows } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(async ({ id }) => {
  const correction = await one(db().from("v_corrections").select("*").eq("id", recordId(id)).maybeSingle());
  const history = await rows(
    db().from("audit_logs").select("*").eq("entity", "訂正申請").eq("entity_code", correction.code).order("id", { ascending: false }),
  );
  return { correction, history };
}, { roles: viewers("SCR-33") });

import { route, rows, run, text } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(
  () => rows(
    db().from("v_participants").select("id, code, name, kind, basis, valid_to, qualification_status, days_left, qualification_error").order("code").limit(500),
  ),
  { roles: viewers("SCR-06", "SCR-09") },
);

export const POST = route(({ user, body }) =>
  run("save_participant", {
    p_actor: user.id, p_id: null, p_code: text(body.code), p_name: text(body.name), p_kind: text(body.kind),
    p_contact: text(body.contact), p_note: text(body.note),
  }),
);

import { route, rows, run, text } from "@/lib/api";
import { db } from "@/lib/supabase";

export const GET = route(() => rows(db().from("v_participants").select("*").order("code").limit(500)));

export const POST = route(({ user, body }) =>
  run("save_participant", {
    p_actor: user.id, p_id: null, p_code: text(body.code), p_name: text(body.name), p_kind: text(body.kind),
    p_contact: text(body.contact), p_note: text(body.note),
  }),
);

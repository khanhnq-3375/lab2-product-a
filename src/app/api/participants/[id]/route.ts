import { one, recordId, route, rows, run, text } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

export const GET = route(async ({ id }) => {
  const participant = await one(db().from("v_participants").select("*").eq("id", recordId(id)).maybeSingle());
  const history = await rows(
    db().from("audit_logs").select("*").in("entity", ["参加者", "参加資格"]).eq("participant_code", participant.code)
      .order("id", { ascending: false }).limit(50),
  );
  return { participant, history };
}, { roles: viewers("SCR-07", "SCR-08") });

export const PUT = route(({ user, id, body }) =>
  run("save_participant", {
    p_actor: user.id, p_id: recordId(id), p_code: null, p_name: text(body.name), p_kind: null,
    p_contact: text(body.contact), p_note: text(body.note),
  }),
);

import { date, recordId, route, run, text } from "@/lib/api";

export const PUT = route(({ user, id, body }) =>
  run("save_qualification", {
    p_actor: user.id, p_participant: recordId(id), p_reference: text(body.reference_no),
    p_from: date(body.valid_from), p_to: date(body.valid_to), p_status: text(body.status), p_reason: text(body.reason),
  }),
);

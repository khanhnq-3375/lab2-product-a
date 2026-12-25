import { recordId, route, run, text } from "@/lib/api";

export const POST = route(({ user, id, body }) =>
  run("record_evaluation", {
    p_actor: user.id, p_lot: recordId(id), p_result: text(body.result),
    p_comment: text(body.comment), p_change_reason: text(body.change_reason),
  }),
);

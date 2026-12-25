import { recordId, route, run, text } from "@/lib/api";

export const POST = route(({ user, id, body }) =>
  run("decide_correction", { p_actor: user.id, p_request: recordId(id), p_decision: text(body.decision), p_comment: text(body.comment) }),
);

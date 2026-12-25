import { recordId, route, run, text } from "@/lib/api";

export const POST = route(({ user, id, body }) =>
  run("confirm_delivery_exception", { p_actor: user.id, p_delivery: recordId(id), p_comment: text(body.comment) }),
);

import { recordId, route, run, text } from "@/lib/api";

export const POST = route(({ user, id, body }) =>
  run("cancel_trade", { p_actor: user.id, p_trade: recordId(id), p_reason: text(body.reason) }),
);

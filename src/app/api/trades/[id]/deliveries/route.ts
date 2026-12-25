import { int, oneOf, recordId, route, run, text } from "@/lib/api";

const EXCEPTIONS = ["不足", "超過", "返却", "部分キャンセル"] as const;

export const POST = route(({ user, id, body }) =>
  run("record_delivery", {
    p_actor: user.id, p_trade: recordId(id), p_qty: int(body.qty), p_receiver: text(body.receiver_name),
    p_exception_kind: oneOf(body.exception_kind, EXCEPTIONS), p_exception_reason: text(body.exception_reason),
  }),
);

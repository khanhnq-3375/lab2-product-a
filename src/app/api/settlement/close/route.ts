import { ApiError, date, route, run } from "@/lib/api";

export const POST = route(({ user, body }) => {
  const businessDate = date(body.business_date);
  if (!businessDate) throw new ApiError(400, "業務日が正しくありません");
  return run("close_business_day", { p_actor: user.id, p_date: businessDate });
});

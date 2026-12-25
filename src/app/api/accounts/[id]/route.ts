import { ApiError, one, route, rows, run, text } from "@/lib/api";
import { viewers } from "@/lib/screen-access";
import { db } from "@/lib/supabase";

const uuid = (id: string) => {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new ApiError(404, "データが見つかりません");
  return id;
};

export const GET = route(
  async ({ id }) => {
    const account = await one(
      db().from("profiles").select("id, email, display_name, status, profile_roles(role_code)").eq("id", uuid(id)).maybeSingle(),
    );
    const history = await rows(
      db().from("audit_logs").select("*").eq("entity", "アカウント").eq("action", "権限変更").eq("entity_code", account.email)
        .order("id", { ascending: false }).limit(50),
    );
    return { account, history };
  },
  { roles: viewers("SCR-04") },
);

export const PUT = route(({ user, id, body }) =>
  run("save_account", {
    p_actor: user.id,
    p_profile: uuid(id),
    p_roles: Array.isArray(body.roles) ? body.roles.filter((r) => typeof r === "string") : [],
    p_status: text(body.status),
    p_reason: text(body.reason),
  }),
);

import { ApiError, errorResponse, readBody, text } from "@/lib/api";
import { authClient, db } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = await readBody(request);
    const email = text(body.email).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) throw new ApiError(400, "IDとパスワードを入力してください");

    const admin = db();
    const record = async (succeeded: boolean, reason: string | null) => {
      const { error } = await admin.rpc("record_login", { p_email: email, p_succeeded: succeeded, p_reason: reason });
      if (error) throw error;
    };

    const locked = await admin.rpc("login_locked", { p_email: email });
    if (locked.error) throw locked.error;
    if (locked.data) throw new ApiError(429, "ログインに5回失敗したため、一時的にロックしています。10分後に再度お試しください");

    const auth = await authClient();
    const { data, error } = await auth.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.status === 429) throw new ApiError(429, "ログインの試行が多すぎます。しばらくしてから再度お試しください");
      if (error.code !== "invalid_credentials") throw error;
      await record(false, "IDまたはパスワード不一致");
      throw new ApiError(401, "IDまたはパスワードが正しくありません");
    }

    const profile = await admin.from("profiles").select("status").eq("id", data.user.id).maybeSingle();
    if (profile.error) throw profile.error;
    if (profile.data?.status !== "active") {
      await auth.auth.signOut({ scope: "local" });
      await record(false, "停止中のアカウント");
      throw new ApiError(403, "このアカウントは停止されています。システム管理者に連絡してください");
    }
    await record(true, null);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

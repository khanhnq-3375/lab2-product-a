import { errorResponse } from "@/lib/api";
import { authClient } from "@/lib/supabase";

export async function POST() {
  try {
    const auth = await authClient();
    await auth.auth.signOut({ scope: "local" });
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

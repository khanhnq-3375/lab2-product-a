import "server-only";
import { cache } from "react";
import type { Role, User } from "./roles";
import { authClient, db } from "./supabase";

export const getUser = cache(async (): Promise<User | null> => {
  const auth = await authClient();
  const { data } = await auth.auth.getClaims();
  if (!data?.claims) return null;

  const { data: profile, error } = await db()
    .from("profiles")
    .select("id, email, display_name, status, profile_roles(role_code)")
    .eq("id", data.claims.sub)
    .maybeSingle();
  if (error) throw error;
  if (!profile || profile.status !== "active") return null;
  return {
    id: profile.id,
    email: profile.email,
    name: profile.display_name,
    roles: profile.profile_roles.map((r) => r.role_code as Role),
  };
});

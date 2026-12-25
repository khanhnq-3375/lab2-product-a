import { route, rows } from "@/lib/api";
import { db } from "@/lib/supabase";

export const GET = route(
  () => rows(db().from("profiles").select("id, email, display_name, status, profile_roles(role_code)").order("email")),
  { roles: ["ROLE-SYS-ADMIN"] },
);

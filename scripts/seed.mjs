import { createClient } from "@supabase/supabase-js";
import { ACCOUNTS, seedBusiness } from "./seed-data.mjs";

const { SUPABASE_URL, SUPABASE_SECRET_KEY, DEMO_PASSWORD } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !DEMO_PASSWORD) {
  console.error("Thiếu SUPABASE_URL, SUPABASE_SECRET_KEY hoặc DEMO_PASSWORD trong .env.local");
  process.exit(1);
}
if (!process.argv.includes("--reset")) {
  console.error(`Lệnh này XÓA toàn bộ dữ liệu nghiệp vụ trong ${SUPABASE_URL} rồi đổ lại dữ liệu mẫu. Chạy lại với --reset để đồng ý.`);
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};
const db = {
  rpc: async (name, args) => unwrap(await supabase.rpc(name, args)),
  insert: async (table, rows) => unwrap(await supabase.from(table).insert(rows).select()),
};

await db.rpc("reset_demo", {});
const { users } = unwrap(await supabase.auth.admin.listUsers({ perPage: 1000 }));
const actors = {};
for (const a of ACCOUNTS) {
  const attributes = { email: a.email, password: DEMO_PASSWORD, email_confirm: true };
  const existing = users.find((u) => u.email === a.email);
  const { user } = unwrap(
    existing ? await supabase.auth.admin.updateUserById(existing.id, attributes) : await supabase.auth.admin.createUser(attributes),
  );
  actors[a.key] = user.id;
}
await db.insert("profiles", ACCOUNTS.map((a) => ({ id: actors[a.key], email: a.email, display_name: a.name, status: a.status ?? "active" })));
await db.insert("profile_roles", ACCOUNTS.flatMap((a) => a.roles.map((role_code) => ({ profile_id: actors[a.key], role_code }))));
await seedBusiness(db, actors);
console.log(`Đã đổ dữ liệu mẫu và ${ACCOUNTS.length} tài khoản demo.`);

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { ACCOUNTS } from "../scripts/seed-data.mjs";

export type Result = { ok: boolean; error?: string; id?: number; code?: string } & Record<string, unknown>;

const MIGRATIONS = join(import.meta.dirname, "../supabase/migrations");

async function createBase() {
  const pg = new PGlite();
  await pg.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create role migration_owner bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    grant usage on schema auth to migration_owner;
    grant references on auth.users to migration_owner;
    grant usage, create on schema public to migration_owner;
    set role migration_owner;
  `);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await pg.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  await pg.exec("reset role");

  const actors: Record<string, string> = {};
  for (const [i, a] of ACCOUNTS.entries()) {
    const id = `00000000-0000-0000-0000-${String(i + 1).padStart(12, "0")}`;
    actors[a.key] = id;
    await pg.query("insert into auth.users values ($1)", [id]);
    await pg.query("insert into public.profiles (id, email, display_name, status) values ($1, $2, $3, $4)", [
      id, a.email, a.name, a.status ?? "active",
    ]);
    for (const role of a.roles) await pg.query("insert into public.profile_roles values ($1, $2)", [id, role]);
  }
  return { pg, actors };
}

let base: ReturnType<typeof createBase> | undefined;

/** Each call returns a fresh copy of one migrated database, so tests stay independent. */
export async function createDb() {
  const { pg: source, actors } = await (base ??= createBase());
  const pg = (await source.clone()) as PGlite;

  // The app reaches the database as service_role, which owns nothing. Superuser would hide missing rights.
  const query = <T>(sql: string, params: unknown[] = []) =>
    pg.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return (await tx.query<T>(sql, params)).rows;
    });

  const db = {
    async rpc(name: string, args: Record<string, unknown>): Promise<Result> {
      const keys = Object.keys(args);
      const list = keys.map((k, i) => `${k} => $${i + 1}`).join(", ");
      const rows = await query<{ r: Result }>(`select public.${name}(${list}) as r`, Object.values(args));
      return rows[0].r;
    },
    async insert(table: string, rows: Record<string, unknown>[]) {
      return query<Record<string, unknown>>(
        `insert into public.${table} (${Object.keys(rows[0]).join(", ")})
         select ${Object.keys(rows[0]).join(", ")} from jsonb_populate_recordset(null::public.${table}, $1) returning *`,
        [JSON.stringify(rows)],
      );
    },
    all: <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => query<T>(sql, params),
  };
  return { pg, db, actors };
}

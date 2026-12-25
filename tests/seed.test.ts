import { expect, it } from "vitest";
import { CLOSED_DAYS, OPEN_DAY, seedBusiness } from "../scripts/seed-data.mjs";
import { createDb } from "./db";

it("seeds closed days, one open day and work in every state", async () => {
  const { db, actors } = await createDb();
  await seedBusiness(db, actors);

  const closed = await db.all<{ d: string }>("select business_date::text as d from business_days where status = 'closed' order by 1");
  expect(closed.map((r) => r.d)).toEqual(CLOSED_DAYS);
  expect(await db.all("select current_business_date()::text as d")).toEqual([{ d: OPEN_DAY }]);

  const states = await db.all<{ s: string }>("select distinct delivery_status as s from v_trades where business_date = $1", [OPEN_DAY]);
  expect(states.map((r) => r.s).sort()).toEqual(["例外", "完了", "引渡し中", "待機中"].sort());
  const lots = await db.all<{ s: string }>("select distinct status as s from v_lots");
  expect(lots.map((r) => r.s)).toEqual(expect.arrayContaining(["受付", "下見済"]));
  const requests = await db.all<{ s: string }>("select status as s from v_corrections order by id");
  expect(requests.map((r) => r.s)).toEqual(["承認", "追加情報要求", "申請中"]);

  const mismatched = await db.all(`
    select l.code from lots l join lot_movements m on m.lot_id = l.id
    group by l.id having sum(m.delta) <> l.available_qty`);
  expect(mismatched).toEqual([]);
});

it("clears every record so the seed can run again", async () => {
  const { db } = await createDb();
  await db.rpc("reset_demo", {});
  const [left] = await db.all("select (select count(*) from profiles)::int as profiles, (select count(*) from audit_logs)::int as logs, (select count(*) from roles)::int as roles");
  expect(left).toEqual({ profiles: 0, logs: 0, roles: 8 });
});

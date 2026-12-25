/// <reference types="vite/client" />
import { expect, it } from "vitest";
import { ROLES, type Role, type User } from "../src/lib/roles";
import { canOpen } from "../src/lib/screen-access";

const PAGES = Object.keys(import.meta.glob("../src/app/**/page.tsx"))
  .filter((file) => file.includes("/(app)/"))
  .map((file) => file.replace("../src/app/(app)", "").replace("/page.tsx", "").replaceAll("[id]", "1") || "/");
const ALL = Object.keys(ROLES) as Role[];
const user = (...roles: Role[]): User => ({ id: "u", email: "u@example.com", name: "u", roles });

/** Written out here instead of being read from the code, so a wrong edit there fails. */
const EXPECTED: Record<string, Role[]> = {
  "/": ALL,
  "/lots": ["ROLE-INTAKE", "ROLE-JUDGE", "ROLE-TRADE"],
  "/lots/new": ["ROLE-INTAKE"],
  "/lots/1": ["ROLE-INTAKE", "ROLE-JUDGE", "ROLE-TRADE"],
  "/lots/1/evaluation": ["ROLE-JUDGE"],
  "/trades": ["ROLE-TRADE", "ROLE-SETTLEMENT", "AUDITOR"],
  "/trades/1": ["ROLE-TRADE", "ROLE-SETTLEMENT", "AUDITOR"],
  "/trades/new": ["ROLE-TRADE"],
  "/seri/new": ["ROLE-TRADE"],
  "/deliveries": ["ROLE-DELIVERY", "APPROVER"],
  "/deliveries/1": ["ROLE-DELIVERY", "APPROVER"],
  "/settlement": ["ROLE-SETTLEMENT"],
  "/settlement/close": ["ROLE-SETTLEMENT"],
  "/corrections": ["ROLE-TRADE", "ROLE-SETTLEMENT", "APPROVER"],
  "/corrections/new": ["ROLE-TRADE", "ROLE-SETTLEMENT"],
  "/corrections/1": ["ROLE-TRADE", "ROLE-SETTLEMENT", "APPROVER"],
  "/participants": ["ROLE-TRADE", "ROLE-SYS-ADMIN"],
  "/participants/expiring": ["ROLE-TRADE", "ROLE-SYS-ADMIN"],
  "/participants/new": ["ROLE-SYS-ADMIN"],
  "/participants/1": ["ROLE-SYS-ADMIN"],
  "/participants/1/qualification": ["ROLE-SYS-ADMIN"],
  "/accounts": ["ROLE-SYS-ADMIN"],
  "/accounts/1": ["ROLE-SYS-ADMIN"],
  "/audit": ["AUDITOR", "ROLE-SYS-ADMIN"],
};

it("lists every page of the app", () => {
  expect(PAGES.sort()).toEqual(Object.keys(EXPECTED).sort());
});

it.each(Object.entries(EXPECTED))("%s", (path, allowed) => {
  expect(ALL.filter((role) => canOpen(user(role), path))).toEqual(ALL.filter((r) => allowed.includes(r)));
});

it("ignores the query string and refuses unknown pages", () => {
  expect(canOpen(user("ROLE-SETTLEMENT"), "/settlement?date=2026-12-24")).toBe(true);
  expect(canOpen(user(...ALL), "/not-listed")).toBe(false);
  expect(canOpen(user(), "/")).toBe(true);
  expect(canOpen(user(), "/lots")).toBe(false);
});

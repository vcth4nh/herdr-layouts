// What `cswap list --json` prints on each machine of the sample fleet (herdr-fake.js), in
// cswap's own shape (schema 1, as its versions 1.1.0 to 1.5.0 print it), with invented
// accounts. Three accounts: dana (Ultra), lee (Max 5x) and sam (Ultra).
//   this computer  1 dana, in use; 2 lee; 3 sam
//   alpha          1 lee, whose login there no longer works; 2 sam, in use; 3 dana
//   bravo          1 sam, in use; 2 dana, whose usage could not be read just now
//   charlie        no cswap
const m = 60, h = 3600, d = 86400;
const at = (s) => new Date(Date.now() + s * 1000).toISOString();
const win = (pct, s, more = {}) => ({ pct, resetsAt: at(s), countdown: "", clock: "", ...more });

export const DANA = { email: "dana@example.com", org: "0a000000-0000-4000-8000-000000000001", plan: "Ultra" };
export const LEE = { email: "lee@example.org", org: "0a000000-0000-4000-8000-000000000002", plan: "Max 5x" };
export const SAM = { email: "sam@example.net", org: "0a000000-0000-4000-8000-000000000003", plan: "Ultra" };

export const USED = {
  dana: () => ({ sevenDay: win(10, 2 * d + 5 * h), scoped: [win(14, 2 * d + 5 * h, { name: "Fable" })] }),
  lee: () => ({ fiveHour: win(58, 41 * m), sevenDay: win(99, 15 * h + 31 * m), scoped: [win(85, 15 * h + 31 * m, { name: "Fable" })] }),
  sam: () => ({ sevenDay: win(39, 1 * d + 23 * h), scoped: [win(66, 1 * d + 23 * h, { name: "Fable" })] }),
};

// One row. o: { active, age (seconds), status, last (usage it last read well), lastAge }.
export function row(number, who, usage, o = {}) {
  const status = o.status ?? "ok";
  const out = {
    number, email: who.email, organizationName: `${who.email}'s Organization`, organizationUuid: who.org,
    isOrganization: true, active: Boolean(o.active), usageStatus: status, usage: status === "ok" ? usage : null,
    plan: { label: who.plan, tier: "", expired: false },
  };
  if (status === "ok") Object.assign(out, { usageFetchedAt: at(-(o.age ?? 0)), usageAgeSeconds: o.age ?? 0 });
  else if (o.last) Object.assign(out, { lastGoodUsage: o.last, lastGoodFetchedAt: at(-o.lastAge), lastGoodAgeSeconds: o.lastAge });
  return out;
}
const list = (rows) => JSON.stringify({ schemaVersion: 1, activeAccountNumber: rows.find((r) => r.active)?.number ?? null, accounts: rows });

// What each machine prints, by its name ("" is this computer).
export const lists = () => ({
  "": list([row(1, DANA, USED.dana(), { active: true, age: 40 }), row(2, LEE, USED.lee(), { age: 40 }), row(3, SAM, USED.sam(), { age: 40 })]),
  alpha: list([row(1, LEE, null, { status: "relogin_required", last: USED.lee(), lastAge: 3 * h }), row(2, SAM, USED.sam(), { active: true, age: 4 * m }), row(3, DANA, USED.dana(), { age: 4 * m })]),
  bravo: list([row(1, SAM, USED.sam(), { active: true, age: 9 * m }), row(2, DANA, null, { status: "unavailable", last: USED.dana(), lastAge: 50 * m })]),
  charlie: "@@none\n",
});

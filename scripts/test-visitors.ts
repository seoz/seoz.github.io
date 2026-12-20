import assert from "node:assert/strict";
import { reportRequests, summarize } from "../src/lib/visitorReports";

const row = (label: string, value: number) => ({ dimensionValues: [{ value: label }], metricValues: [{ value: String(value) }] });
const now = new Date("2026-01-01T01:00:00Z");
const data = summarize([
  { metadata: { timeZone: "America/Los_Angeles" }, rows: [{ metricValues: [3, 4, 7].map(value => ({ value: String(value) })) }] },
  { rows: [row("20251231", 5), row("20251225", 2)] },
  { rows: [row("/careers", 1), row("/careers/", 2), row("/", 4)] }, {}, {}, {},
], 7, now);
assert.deepEqual(data.trend.map(d => d.value), [2, 0, 0, 0, 0, 0, 5]);
assert.equal(data.users, 3);
assert.equal(data.sessions, 4);
assert.equal(data.views, 7);
assert.deepEqual(data.pages, [{ label: "/", value: 4 }, { label: "/careers", value: 3 }]);
assert.equal(summarize([{}, {}, {}, {}, {}, {}], 90, now).views, 0);
assert.throws(() => summarize([], 7, now));
for (const period of [7, 30, 90] as const) {
  const queries = reportRequests(period);
  assert.equal(queries.length, 6);
  assert.equal(queries[0].dateRanges[0].startDate, `${period - 1}daysAgo`);
  assert(!JSON.stringify(queries).includes("seoz_admin"));
}

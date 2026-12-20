import assert from "node:assert/strict";
import { seedProjects } from "../src/data/seed";
import { categoriesFor, isValidProject, projectGroups, projectOrderUpdates } from "../src/lib/projects";

const project = {
  id: "sample", title: { en: "Sample", ko: "예시" },
  description: { en: "My **project**\n\nDetails", ko: "직접 만든 프로젝트" },
  order: 2, image: "", demoUrl: "", sourceUrl: "",
};
const invalid = [
  { categories: "games" }, { categories: ["missing"] }, { categories: ["ai", "ai"] },
  { categories: [null] }, { categories: [], extra: true },
  { id: "wrong" }, { extra: true }, { order: -1 }, { order: 10001 }, { order: 1.5 },
  { title: { en: "English" } }, { description: { en: " ", ko: "설명" } },
  { title: { en: "x".repeat(12001), ko: "제목" } }, { image: "//example.org" },
  { demoUrl: "javascript:alert(1)" }, { sourceUrl: "data:text/plain,test" },
];
const edited = { ...project, categories: ["ai", "education"], order: 1, image: "/cover.jpg", demoUrl: "https://example.org", sourceUrl: "https://github.com/example" };
assert.deepEqual(seedProjects, []);
const game = { ...project, id: "mochi-shooter", order: 1 };
const scanner = { ...project, id: "receipts-scanner", order: 3 };
assert.deepEqual(categoriesFor(game), ["games"]);
assert.deepEqual(categoriesFor({ ...game, categories: [] }), []);
assert.deepEqual(categoriesFor({ ...game, categories: ["ai"] }), ["ai"]);
const rows = [game, project, scanner];
assert.deepEqual(projectGroups(rows).map(({ id, items }) => [id, items.map((p) => p.id)]), [
  ["games", [game.id]], ["ai", [scanner.id]], ["productivity", [scanner.id]], ["uncategorized", [project.id]],
]);
assert.deepEqual(projectOrderUpdates(rows, scanner.id, game.id), [
  { id: scanner.id, order: 1 }, { id: game.id, order: 2 }, { id: project.id, order: 3 },
]);
assert.deepEqual(projectOrderUpdates(rows, game.id, project.id), [
  { id: project.id, order: 1 }, { id: game.id, order: 2 },
]);
assert.deepEqual(projectOrderUpdates(rows, game.id, game.id), []);
assert.deepEqual(projectOrderUpdates(rows, game.id, "gone"), []);
assert.deepEqual(rows.map((row) => row.order), [1, 2, 3]);
for (const value of [project, { ...project, categories: [] }, edited]) assert.ok(isValidProject(value, project.id));
for (const changes of invalid) assert.equal(isValidProject({ ...project, ...changes }, project.id), false);
console.log("Project validation and empty seed passed.");

if (process.argv.includes("--emulator")) {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  assert.ok(host && /^(localhost|127\.0\.0\.1):\d+$/.test(host));
  const url = `http://${host}/v1/projects/demo-portfolio/databases/seozcom/documents/projects/sample`;
  const encode = (value: unknown): unknown => {
    if (value === null) return { nullValue: null };
    if (typeof value === "string") return { stringValue: value };
    if (typeof value === "number") return Number.isInteger(value) ? { integerValue: value } : { doubleValue: value };
    if (typeof value === "boolean") return { booleanValue: value };
    if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
    return { mapValue: { fields: Object.fromEntries(Object.entries(value as object).map(([key, item]) => [key, encode(item)])) } };
  };
  const token = (email: string, verified = true, provider = "google.com") => {
    const payload = { sub: "test-admin", user_id: "test-admin", aud: "demo-portfolio", iss: "https://securetoken.google.com/demo-portfolio", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, email, email_verified: verified, firebase: { sign_in_provider: provider } };
    return `${Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url")}.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.`;
  };
  const request = (method: string, auth?: string, data?: object) => fetch(url, {
    method, headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
    body: data && JSON.stringify((encode(data) as { mapValue: unknown }).mapValue),
  });
  const email = "seojuyung@gmail.com";
  const admin = token(email);
  for (const data of [project, { ...project, categories: [] }, edited]) {
    const response = await request("PATCH", admin, data);
    assert.ok(response.ok, await response.text());
  }
  const saved = await (await request("GET")).json() as { fields: { order: { integerValue: string } } };
  assert.equal(saved.fields.order.integerValue, "1");
  for (const changes of invalid) {
    assert.equal((await request("PATCH", admin, { ...project, ...changes })).status, 403, JSON.stringify(changes));
  }
  for (const auth of [undefined, token("other@example.com"), token(email, false), token(email, true, "password")]) {
    assert.equal((await request("PATCH", auth, project)).status, 403);
    assert.equal((await request("DELETE", auth)).status, 403);
  }
  assert.ok((await request("DELETE", admin)).ok);
  assert.equal((await request("GET")).status, 404);
  console.log("Project CRUD, public reads, identity and schema rules passed.");
}

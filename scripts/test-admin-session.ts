import assert from "node:assert/strict";
import { adminSessionRemaining } from "../src/lib/adminSession";

const now = 1800000000000;
const claims = { auth_time: now / 1000, email: "seojuyung@gmail.com", email_verified: true };
const valid = { claims, signInProvider: "google.com" };
const lifetime = 8 * 3600_000;
assert.equal(adminSessionRemaining(valid, now), lifetime);
assert.equal(adminSessionRemaining(valid, now + lifetime - 1), 1);
assert.equal(adminSessionRemaining(valid, now + lifetime), 0);
assert.equal(adminSessionRemaining(null, now), 0);
assert.equal(adminSessionRemaining({ ...valid, signInProvider: "password" }, now), 0);
for (const changes of [
  { email: "other@example.org" }, { email_verified: false }, { auth_time: undefined },
  { auth_time: "0" }, { auth_time: claims.auth_time + 1 },
]) {
  assert.equal(adminSessionRemaining({ ...valid, claims: { ...claims, ...changes } }, now), 0);
}

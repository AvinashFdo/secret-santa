// Tenant gate tests. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { identityFromClaims, isAllowedEmailDomain, isAllowedSignIn } from "./claims";

const NEXT = "a7cf7fea-aba1-434b-bb71-a2dba8ee2cfc";
const CAMPUS = "68b3ba5d-fab9-4be9-af7a-d2032800fd0b";
const OTHER = "11111111-1111-1111-1111-111111111111";
const iss = (tid: string) => `https://login.microsoftonline.com/${tid}/v2.0`;
const claims = (tid: string, email: string) => ({ tid, iss: iss(tid), email });

test("each domain is accepted with its own tenant", () => {
  assert.equal(isAllowedSignIn(claims(NEXT, "alice@nexteducationgroup.com")), true);
  assert.equal(isAllowedSignIn(claims(NEXT, "alice@leadershiplab.me")), true);
  assert.equal(isAllowedSignIn(claims(CAMPUS, "bob@next.lk")), true);
  assert.equal(isAllowedSignIn(claims(CAMPUS, "bob@londonmet.next.lk")), true);
});

test("each domain is rejected with the other tenant", () => {
  assert.equal(isAllowedSignIn(claims(CAMPUS, "alice@nexteducationgroup.com")), false);
  assert.equal(isAllowedSignIn(claims(CAMPUS, "alice@leadershiplab.me")), false);
  assert.equal(isAllowedSignIn(claims(NEXT, "bob@next.lk")), false);
  assert.equal(isAllowedSignIn(claims(NEXT, "bob@londonmet.next.lk")), false);
});

test("look-alike domains are rejected (exact match only)", () => {
  for (const email of [
    "x@evil-next.lk",
    "x@next.lk.evil.com",
    "x@sub.londonmet.next.lk",
    "x@evil.nexteducationgroup.com",
    "x@leadershiplab.me.evil.com",
    "x@leadershiplab.mee",
    "x@xnext.lk",
    "x@londonmet.next.lk.evil.com",
  ]) {
    assert.equal(isAllowedSignIn(claims(NEXT, email)), false, `NEXT: ${email}`);
    assert.equal(isAllowedSignIn(claims(CAMPUS, email)), false, `CAMPUS: ${email}`);
    assert.equal(isAllowedEmailDomain(email), false, `domain list: ${email}`);
  }
});

test("fails closed on missing or wrong tenant and issuer", () => {
  assert.equal(isAllowedSignIn({ iss: iss(NEXT), email: "a@nexteducationgroup.com" }), false, "missing tid");
  assert.equal(isAllowedSignIn(claims(OTHER, "a@nexteducationgroup.com")), false, "unknown tenant");
  assert.equal(isAllowedSignIn({ tid: NEXT, iss: iss(CAMPUS), email: "a@nexteducationgroup.com" }), false, "iss/tid mismatch");
  assert.equal(isAllowedSignIn({ tid: NEXT, iss: iss(NEXT) }), false, "no email");
  assert.equal(isAllowedSignIn(claims("toString", "a@nexteducationgroup.com")), false, "prototype key as tid");
  assert.equal(isAllowedSignIn(claims(NEXT, "x@gmail.com")), false, "guest account");
});

test("identity is the lowercased email, falling back to preferred_username", () => {
  assert.equal(identityFromClaims({ email: "  Alice.Kim@LeadershipLab.ME " }), "alice.kim@leadershiplab.me");
  assert.equal(identityFromClaims({ preferred_username: "Bob@LondonMet.Next.lk" }), "bob@londonmet.next.lk");
  assert.equal(isAllowedSignIn({ tid: CAMPUS, iss: iss(CAMPUS), preferred_username: "Bob@LondonMet.Next.lk" }), true);
});

test("all four domains are in the combined list", () => {
  for (const d of ["nexteducationgroup.com", "leadershiplab.me", "next.lk", "londonmet.next.lk"])
    assert.equal(isAllowedEmailDomain(`a@${d}`), true, d);
});

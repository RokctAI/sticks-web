// What an error is called on the Errors page. Run: node --experimental-strip-types --test tests/error-words.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { errorWords, fileOf, kindOf, saidOf } from "../templates/app/handson/control/errors/error-words.ts";

const say = (where: string, error: string) => {
  const { part, what } = errorWords({ where, error });
  return `${part}: ${what}`;
};

test("an error is named by its place and its kind", () => {
  assert.equal(say("billing/pay.py:take:88", "TimeoutError: made up"), "Payments: no answer in time");
  assert.equal(say("crm/lead.py:save:41", "KeyError: 'name'"), "Customers: a fault in our code");
  assert.equal(say("pulsar_erp/by_hand.py:get:12", "DoesNotExistError: SINV-1"), "Books: something wasn't there");
  assert.equal(say("mail/send.py:go:3", "ConnectionRefusedError: [Errno 111]"), "Email: it couldn't connect");
  assert.equal(say("tenders/feed.py:read:67", "PermissionError: no"), "Tenders: it wasn't allowed");
});

test("one that nothing fits is still named, and never raw", () => {
  assert.equal(say("?", "Strange"), "The platform: something went wrong");
  assert.equal(say("x.py", "Exception: the server answered 429"), "The platform: asked too often, or out of credit");
});

test("the error's own name, words and file", () => {
  assert.equal(kindOf("KeyError: 'a: b'"), "KeyError");
  assert.equal(saidOf("KeyError: 'a: b'"), "'a: b'");
  assert.equal(saidOf("KeyError"), "");
  assert.equal(fileOf("billing/pay.py:take:88"), "billing/pay.py");
});

import assert from "node:assert/strict";
import test from "node:test";

import { slugify } from "../src/slugify.js";

const cases = [
  ["Hello World", "hello-world"],
  ["  Hello,   World!  ", "hello-world"],
  ["Foo_Bar", "foo-bar"],
  ["Rock & Roll", "rock-roll"],
  ["a1B2", "a1b2"],
  ["already-a-slug", "already-a-slug"],
  ["---", ""],
  ["", ""],
  ["!!!", ""],
  ["Ünïcôde", "n-c-de"],
  ["tabs\tand\nnewlines", "tabs-and-newlines"],
  ["9 lives", "9-lives"],
];

for (const [input, expected] of cases) {
  test(`slugify(${JSON.stringify(input)}) === ${JSON.stringify(expected)}`, () => {
    assert.equal(slugify(input), expected);
  });
}

test("does not mutate its argument or depend on call order", () => {
  assert.equal(slugify("Hello World"), "hello-world");
  assert.equal(slugify("Hello World"), "hello-world");
});

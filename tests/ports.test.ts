import test from "node:test";
import assert from "node:assert/strict";

import { PortSpecError, parsePortSpec } from "../src/ports.ts";

test("parsePortSpec rejects empty items", () => {
  assert.throws(() => parsePortSpec("8000,,8001"), PortSpecError);
});

test("parsePortSpec rejects reversed ranges", () => {
  assert.throws(() => parsePortSpec("8100-8000"), PortSpecError);
});

test("parsePortSpec rejects ranges larger than the cap", () => {
  assert.throws(() => parsePortSpec("1-5000"), PortSpecError);
});

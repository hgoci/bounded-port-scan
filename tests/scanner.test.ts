import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";

import { PortSpecError, parsePortSpec } from "../src/ports.ts";
import { checkPort, scanPorts, summarize } from "../src/scanner.ts";
import type { PortState } from "../src/scanner.ts";

test("parsePortSpec expands ranges and removes duplicates", () => {
  assert.deepEqual(parsePortSpec("8000-8002,8001,9000"), [8000, 8001, 8002, 9000]);
});

test("parsePortSpec rejects reversed ranges", () => {
  assert.throws(() => parsePortSpec("8100-8000"), PortSpecError);
});

test("checkPort reports a listening port as open", async () => {
  const server = net.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address !== null && typeof address === "object");
  const port = (address as { port: number }).port;
  try {
    assert.equal(await checkPort("127.0.0.1", port, 500), "open");
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("scanPorts keeps active checks within the cap", async () => {
  let active = 0;
  let peak = 0;
  const fakeCheck = async (_host: string, port: number): Promise<PortState> => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 10));
    active -= 1;
    return port % 2 === 0 ? "open" : "closed";
  };
  const ports = [1, 2, 3, 4, 5, 6, 7, 8];
  const results = await scanPorts({
    host: "127.0.0.1",
    ports,
    concurrency: 3,
    timeoutMs: 50,
    check: fakeCheck,
  });
  assert.equal(results.length, ports.length);
  assert.ok(peak <= 3);
  assert.deepEqual(summarize(results), { open: 4, closed: 4, timeout: 0, error: 0 });
});

test("scanPorts preserves input order", async () => {
  const fakeCheck = async (_host: string, port: number): Promise<PortState> => {
    await new Promise((resolve) => setTimeout(resolve, port % 2 === 0 ? 15 : 1));
    return "closed";
  };
  const results = await scanPorts({
    host: "127.0.0.1",
    ports: [9, 2, 7],
    concurrency: 2,
    timeoutMs: 50,
    check: fakeCheck,
  });
  assert.deepEqual(results.map((item) => item.port), [9, 2, 7]);
});

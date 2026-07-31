import net from "node:net";

export type PortState = "open" | "closed" | "timeout" | "error";

export interface PortResult {
  port: number;
  state: PortState;
}

export interface ScanOptions {
  host: string;
  ports: number[];
  concurrency: number;
  timeoutMs: number;
  check?: (host: string, port: number, timeoutMs: number) => Promise<PortState>;
}

export interface ScanSummary {
  open: number;
  closed: number;
  timeout: number;
  error: number;
}

export function checkPort(host: string, port: number, timeoutMs: number): Promise<PortState> {
  return new Promise((resolve) => {
    let settled = false;
    const socket = net.createConnection({ host, port });
    const finish = (state: PortState): void => {
      if (settled) {
        return;
      }
      settled = true;
      socket.destroy();
      resolve(state);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish("open"));
    socket.once("timeout", () => finish("timeout"));
    socket.once("error", (error: Error) => {
      const code = (error as { code?: string }).code;
      if (code === "ECONNREFUSED" || code === "EHOSTUNREACH" || code === "ENETUNREACH") {
        finish("closed");
        return;
      }
      finish("error");
    });
  });
}

export async function scanPorts(options: ScanOptions): Promise<PortResult[]> {
  const { host, ports, timeoutMs } = options;
  if (host.trim() === "" || ports.length === 0) {
    return [];
  }
  const concurrency = Math.max(1, Math.min(256, Math.floor(options.concurrency)));
  const check = options.check ?? checkPort;
  const results: PortResult[] = new Array(ports.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(concurrency, ports.length) }, async () => {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= ports.length) {
        return;
      }
      const port = ports[index];
      results[index] = { port, state: await check(host, port, timeoutMs) };
    }
  });
  await Promise.all(workers);
  return results;
}

export function summarize(results: PortResult[]): ScanSummary {
  const summary: ScanSummary = { open: 0, closed: 0, timeout: 0, error: 0 };
  for (const result of results) {
    summary[result.state] += 1;
  }
  return summary;
}

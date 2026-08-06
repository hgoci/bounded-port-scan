import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";

import { PortSpecError, parsePortSpec } from "./ports.ts";
import { scanPorts, summarize } from "./scanner.ts";
import type { PortResult } from "./scanner.ts";

interface CliOptions {
  host: string;
  ports: number[];
  concurrency: number;
  timeoutMs: number;
  json: boolean;
}

function usage(): string {
  return [
    "pscan <host> --ports <list> [options]",
    "",
    "  --ports 8000-8100,9000  ports to check",
    "  --concurrency 32        parallel checks (1-256)",
    "  --timeout 750           connect timeout in ms (100-10000)",
    "  --json                  emit machine-readable output",
  ].join("\n");
}

function parseInteger(value: string | undefined, fallback: number, min: number, max: number, label: string): number {
  if (value === undefined) {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${label} must be an integer between ${min} and ${max}`);
  }
  return parsed;
}

function buildOptions(argv: string[]): CliOptions {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      ports: { type: "string" },
      concurrency: { type: "string", default: "32" },
      timeout: { type: "string", default: "750" },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.help === true) {
    throw new Error(usage());
  }
  const host = positionals[0];
  if (host === undefined || host.trim() === "") {
    throw new Error(`host is required\n\n${usage()}`);
  }
  if (values.ports === undefined) {
    throw new Error(`--ports is required\n\n${usage()}`);
  }
  return {
    host,
    ports: parsePortSpec(values.ports),
    concurrency: parseInteger(values.concurrency, 32, 1, 256, "concurrency"),
    timeoutMs: parseInteger(values.timeout, 750, 100, 10000, "timeout"),
    json: values.json === true,
  };
}

function printTable(host: string, results: PortResult[]): void {
  for (const result of results) {
    console.log(`${String(result.port).padStart(5, " ")}\t${result.state}`);
  }
  const summary = summarize(results);
  console.log(`\n${host}: ${summary.open} open, ${summary.closed} closed, ${summary.timeout} timeout, ${summary.error} error`);
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  try {
    const options = buildOptions(argv);
    const results = await scanPorts({
      host: options.host,
      ports: options.ports,
      concurrency: options.concurrency,
      timeoutMs: options.timeoutMs,
    });
    if (options.json) {
      console.log(JSON.stringify({ host: options.host, summary: summarize(results), results }, null, 2));
    } else {
      printTable(options.host, results);
    }
    return 0;
  } catch (error) {
    if (error instanceof PortSpecError) {
      console.error(`pscan: ${error.message}`);
      return 2;
    }
    const message = error instanceof Error ? error.message : String(error);
    console.error(`pscan: ${message}`);
    return 2;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  main().then((code) => {
    process.exitCode = code;
  });
}

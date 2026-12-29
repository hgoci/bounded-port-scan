# bounded-port-scan

A bounded TypeScript port scanner for checking a small range on one host. It caps in-flight TCP connects so a short scan stays predictable.

## Behavior

- Accepts single ports, inclusive ranges, and comma-separated mixes: `8000-8100,9000`.
- Removes duplicates and preserves first-seen order.
- Uses a fixed worker pool; `--concurrency` is clamped to 1..256.
- Classifies each port as `open`, `closed`, `timeout`, or `error`.
- Refused, unreachable, and timed-out connects are reported without stopping the scan.
- Emits a table by default; `--json` returns the full result set.

## Usage

```sh
node --experimental-strip-types src/cli.ts 127.0.0.1 --ports 8000-8100 --concurrency 32
```

```text
 8000 open
 8001 closed
 8002 timeout
```

## Caveats

- Scans one host at a time by design.
- A `closed` result depends on the local network stack returning an error quickly.
- Timeout values below 100 ms are rejected to avoid noisy results.
- Concurrency and timeout are validated before any connection opens.
- This is a reachability check, not a service fingerprint.

## Tests

```sh
node --experimental-strip-types --test tests/*.test.ts
```

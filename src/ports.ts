export class PortSpecError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PortSpecError";
  }
}

export function parsePortSpec(spec: string): number[] {
  if (spec.trim() === "") {
    throw new PortSpecError("port spec is empty");
  }
  const seen = new Set<number>();
  const ports: number[] = [];
  for (const rawPart of spec.split(",")) {
    const part = rawPart.trim();
    if (part === "") {
      throw new PortSpecError("port spec contains an empty item");
    }
    const match = /^([0-9]{1,5})(?:-([0-9]{1,5}))?$/.exec(part);
    if (match === null) {
      throw new PortSpecError(`invalid port item: ${part}`);
    }
    const start = Number(match[1]);
    const end = match[2] === undefined ? start : Number(match[2]);
    if (start < 1 || start > 65535 || end < 1 || end > 65535) {
      throw new PortSpecError(`port out of range: ${part}`);
    }
    if (end < start) {
      throw new PortSpecError(`range is reversed: ${part}`);
    }
    if (end - start > 4096) {
      throw new PortSpecError(`range is too large: ${part}`);
    }
    for (let port = start; port <= end; port += 1) {
      if (!seen.has(port)) {
        seen.add(port);
        ports.push(port);
      }
    }
  }
  if (ports.length > 8192) {
    throw new PortSpecError("port spec expands past 8192 ports");
  }
  return ports;
}

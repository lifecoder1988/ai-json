// Characters that force quoting in a value
const SPECIAL = new Set([",", ":", "(", ")", "[", "]", "'", "\\", " ", "\n", "\r", "\t"]);

// Strings that must be quoted because they'd parse as non-string types
function looksLikeNonString(s: string): boolean {
  if (s === "+" || s === "-" || s === "~" || s === "") return true;
  return /^-?[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]+)?$/.test(s);
}

function needsQuoting(s: string): boolean {
  if (s.length === 0) return true;
  if (looksLikeNonString(s)) return true;
  for (const ch of s) {
    if (SPECIAL.has(ch)) return true;
  }
  return false;
}

function quoteString(s: string): string {
  if (!needsQuoting(s)) return s;
  const escaped = s
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t");
  return `'${escaped}'`;
}

function quoteKey(s: string): string {
  // Keys don't need quoting for type-ambiguity, only for special chars
  for (const ch of s) {
    if (SPECIAL.has(ch)) {
      const escaped = s
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'")
        .replace(/\n/g, "\\n")
        .replace(/\t/g, "\\t");
      return `'${escaped}'`;
    }
  }
  return s;
}

// Top-level entry point — only objects, arrays, and tables allowed
export function stringifyValue(value: unknown): string {
  if (Array.isArray(value)) return stringifyArray(value, true);
  if (isPlainObject(value)) return stringifyObject(value as Record<string, unknown>);
  throw new Error("AJ top-level value must be an object or array");
}

// Internal: stringify any value (used for nested values)
function stringifyAny(value: unknown): string {
  if (value === null) return "~";
  if (value === true) return "+";
  if (value === false) return "-";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`Cannot stringify ${value}`);
    return String(value);
  }
  if (typeof value === "string") return quoteString(value);
  if (Array.isArray(value)) return stringifyArray(value, false);
  if (isPlainObject(value)) return stringifyObject(value as Record<string, unknown>);
  throw new Error(`Cannot stringify value of type ${typeof value}`);
}

function stringifyObject(obj: Record<string, unknown>): string {
  const pairs = Object.entries(obj).map(
    ([k, v]) => `${quoteKey(k)}:${stringifyAny(v)}`
  );
  return `(${pairs.join(",")})`;
}

function stringifyArray(arr: unknown[], topLevel: boolean): string {
  // Table mode only at top level: 2+ elements, all plain objects, identical key sets
  if (topLevel && arr.length >= 2 && arr.every(isPlainObject)) {
    const keysSets = arr.map((item) =>
      Object.keys(item as Record<string, unknown>).sort().join("\0")
    );
    if (keysSets.every((k) => k === keysSets[0])) {
      return stringifyTable(arr as Record<string, unknown>[]);
    }
  }
  const items = arr.map((v) => stringifyAny(v));
  return `[${items.join(",")}]`;
}

function stringifyTable(rows: Record<string, unknown>[]): string {
  const keys = Object.keys(rows[0]);
  const header = keys.map(quoteKey).join(",");
  const dataRows = rows.map((row) =>
    keys.map((k) => stringifyAny(row[k])).join(",")
  );
  return [header, ...dataRows].join("\n");
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

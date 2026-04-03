export { AJSyntaxError } from "./types.js";
import { Parser } from "./parser.js";

export function parse(input: string): unknown {
  return new Parser(input).parse();
}

export function stringify(value: unknown): string {
  throw new Error("Not implemented");
}

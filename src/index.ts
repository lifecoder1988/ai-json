export { AJSyntaxError } from "./types.js";
import { Parser } from "./parser.js";
import { stringifyValue } from "./stringify.js";

export function parse(input: string): unknown {
  return new Parser(input).parse();
}

export function stringify(value: unknown): string {
  return stringifyValue(value);
}

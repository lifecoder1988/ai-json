import { describe, it, expect } from "vitest";
import { parse, stringify } from "../src/index.js";

describe("roundtrip: parse(stringify(x)) === x", () => {
  const cases: Array<[string, unknown]> = [
    ["empty object", {}],
    ["simple object", { name: "Alice", age: 30, active: true }],
    ["nested object", { a: { b: { c: 1 } } }],
    ["empty array", []],
    ["number array", [1, 2, 3]],
    ["mixed array", [1, "hello", true, false, null]],
    ["object with null", { a: null, b: "test" }],
    ["object with special strings", { msg: "it's a test", path: "a,b" }],
    [
      "table-eligible array",
      [
        { id: 1, name: "Alice", active: true },
        { id: 2, name: "Bob", active: false },
      ],
    ],
    ["nested in table", [
      { name: "A", tags: ["x", "y"], addr: { city: "NYC" } },
      { name: "B", tags: ["z"], addr: { city: "LA" } },
    ]],
    ["empty string value", { a: "" }],
    ["string that looks like number", { a: "42" }],
    ["string that looks like boolean", { a: "+" }],
    ["negative number", { a: -3.14 }],
    ["scientific notation", { a: 1.5e10 }],
    ["string with newline", { a: "line1\nline2" }],
    ["string with tab", { a: "col1\tcol2" }],
    ["key that looks like null", { "~": "val" }],
    ["key that looks like boolean", { "+": "yes", "-": "no" }],
  ];

  for (const [label, value] of cases) {
    it(label, () => {
      const aj = stringify(value);
      const back = parse(aj);
      expect(back).toEqual(value);
    });
  }
});

describe("roundtrip: stringify(parse(s)) preserves data", () => {
  const cases: Array<[string, string]> = [
    ["object", "(name:Alice,age:30)"],
    ["array", "[1,2,3]"],
    ["table", "a,b\n1,2\n3,4"],
    ["nested", "(x:(y:[1,2]))"],
    ["booleans and null", "[+,-,~]"],
  ];

  for (const [label, aj] of cases) {
    it(label, () => {
      const value = parse(aj);
      const reAj = stringify(value);
      const value2 = parse(reAj);
      expect(value2).toEqual(value);
    });
  }
});

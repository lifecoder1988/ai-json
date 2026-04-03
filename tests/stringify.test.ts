import { describe, it, expect } from "vitest";
import { stringify } from "../src/index.js";

describe("stringify", () => {
  it("throws on top-level primitives", () => {
    expect(() => stringify(null)).toThrow();
    expect(() => stringify(true)).toThrow();
    expect(() => stringify(42)).toThrow();
    expect(() => stringify("hello")).toThrow();
  });

  it("stringifies empty object", () => {
    expect(stringify({})).toBe("()");
  });

  it("stringifies simple object", () => {
    expect(stringify({ name: "Alice", age: 30 })).toBe("(name:Alice,age:30)");
  });

  it("stringifies nested object", () => {
    expect(stringify({ a: { b: 1 } })).toBe("(a:(b:1))");
  });

  it("stringifies object with all value types", () => {
    expect(stringify({ a: "hello world", b: "a,b", c: "has'quote", d: "+", e: "~", f: "42", g: "" }))
      .toBe("(a:'hello world',b:'a,b',c:'has\\'quote',d:'+',e:'~',f:'42',g:'')");
  });

  it("stringifies empty array", () => {
    expect(stringify([])).toBe("[]");
  });

  it("stringifies simple array", () => {
    expect(stringify([1, "hello", true])).toBe("[1,hello,+]");
  });

  it("stringifies mixed array with objects", () => {
    expect(stringify([{ a: 1 }, { b: 2 }])).toBe("[(a:1),(b:2)]");
  });

  it("does not use table mode for nested homogeneous arrays", () => {
    const result = stringify({ users: [{ a: 1 }, { a: 2 }] });
    expect(result).toBe("(users:[(a:1),(a:2)])");
  });

  it("uses table mode for homogeneous object arrays", () => {
    const result = stringify([
      { name: "Alice", age: 30 },
      { name: "Bob", age: 25 },
    ]);
    expect(result).toBe("name,age\nAlice,30\nBob,25");
  });

  it("does not use table mode for single object array", () => {
    const result = stringify([{ a: 1 }]);
    expect(result).toBe("[(a:1)]");
  });

  it("does not use table mode for heterogeneous objects", () => {
    const result = stringify([{ a: 1 }, { b: 2 }]);
    expect(result).toBe("[(a:1),(b:2)]");
  });

  it("table mode with nested values", () => {
    const result = stringify([
      { name: "Alice", tags: ["a", "b"] },
      { name: "Bob", tags: ["c"] },
    ]);
    expect(result).toBe("name,tags\nAlice,[a,b]\nBob,[c]");
  });

  it("table mode with null values", () => {
    const result = stringify([
      { a: 1, b: null },
      { a: null, b: 2 },
    ]);
    expect(result).toBe("a,b\n1,~\n~,2");
  });
});

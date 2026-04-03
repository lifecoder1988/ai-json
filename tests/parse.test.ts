import { describe, it, expect } from "vitest";
import { Lexer } from "../src/lexer.js";
import { TokenType } from "../src/types.js";
import { parse } from "../src/index.js";

describe("Lexer", () => {
  function tokens(input: string) {
    const lexer = new Lexer(input);
    const result: Array<{ type: TokenType; value: unknown }> = [];
    while (true) {
      const tok = lexer.next();
      result.push({ type: tok.type, value: tok.value });
      if (tok.type === TokenType.EOF) break;
    }
    return result;
  }

  it("tokenizes delimiters", () => {
    const t = tokens("()[],:");
    expect(t.map((x) => x.type)).toEqual([
      TokenType.LParen,
      TokenType.RParen,
      TokenType.LBracket,
      TokenType.RBracket,
      TokenType.Comma,
      TokenType.Colon,
      TokenType.EOF,
    ]);
  });

  it("tokenizes boolean + and -", () => {
    const t = tokens("[+,-]");
    expect(t[1]).toEqual({ type: TokenType.Boolean, value: true });
    expect(t[3]).toEqual({ type: TokenType.Boolean, value: false });
  });

  it("tokenizes null ~", () => {
    const t = tokens("[~]");
    expect(t[1]).toEqual({ type: TokenType.Null, value: null });
  });

  it("tokenizes integers and floats", () => {
    const t = tokens("[42,3.14,-7,-0.5]");
    expect(t[1]).toEqual({ type: TokenType.Number, value: 42 });
    expect(t[3]).toEqual({ type: TokenType.Number, value: 3.14 });
    expect(t[5]).toEqual({ type: TokenType.Number, value: -7 });
    expect(t[7]).toEqual({ type: TokenType.Number, value: -0.5 });
  });

  it("tokenizes scientific notation", () => {
    const t = tokens("[1e2,1.5E-3]");
    expect(t[1]).toEqual({ type: TokenType.Number, value: 100 });
    expect(t[3]).toEqual({ type: TokenType.Number, value: 0.0015 });
  });

  it("treats partial number patterns as bare strings", () => {
    const t = tokens("[1e,1.2.3,NaN,Infinity]");
    expect(t[1]).toEqual({ type: TokenType.String, value: "1e" });
    expect(t[3]).toEqual({ type: TokenType.String, value: "1.2.3" });
    expect(t[5]).toEqual({ type: TokenType.String, value: "NaN" });
    expect(t[7]).toEqual({ type: TokenType.String, value: "Infinity" });
  });

  it("tokenizes bare strings", () => {
    const t = tokens("[hello,world]");
    expect(t[1]).toEqual({ type: TokenType.String, value: "hello" });
    expect(t[3]).toEqual({ type: TokenType.String, value: "world" });
  });

  it("tokenizes single-quoted strings with escapes", () => {
    const t = tokens("['hello world','it\\'s','a\\\\b','line\\n2']");
    expect(t[1].value).toBe("hello world");
    expect(t[3].value).toBe("it's");
    expect(t[5].value).toBe("a\\b");
    expect(t[7].value).toBe("line\n2");
  });

  it("tokenizes triple-quoted strings", () => {
    const t = tokens("(x:'''hello\nworld''')");
    expect(t[3].value).toBe("hello\nworld");
  });

  it("tokenizes empty string", () => {
    const t = tokens("['']");
    expect(t[1]).toEqual({ type: TokenType.String, value: "" });
  });

  it("+3 is a bare string, not boolean", () => {
    const t = tokens("[+3]");
    expect(t[1]).toEqual({ type: TokenType.String, value: "+3" });
  });
});

describe("parse", () => {
  it("parses empty object", () => {
    expect(parse("()")).toEqual({});
  });

  it("parses simple object", () => {
    expect(parse("(name:Alice,age:30,active:+)")).toEqual({
      name: "Alice",
      age: 30,
      active: true,
    });
  });

  it("parses nested object", () => {
    expect(parse("(a:(b:1),c:[2,3])")).toEqual({
      a: { b: 1 },
      c: [2, 3],
    });
  });

  it("parses empty array", () => {
    expect(parse("[]")).toEqual([]);
  });

  it("parses simple array", () => {
    expect(parse("[1,hello,+,-,~]")).toEqual([1, "hello", true, false, null]);
  });

  it("parses nested array", () => {
    expect(parse("[[1,2],[3,4]]")).toEqual([[1, 2], [3, 4]]);
  });

  it("parses array of objects", () => {
    expect(parse("[(a:1),(a:2)]")).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it("rejects duplicate keys", () => {
    expect(() => parse("(a:1,a:2)")).toThrow();
  });

  it("parses simple table", () => {
    expect(parse("name,age,active\nAlice,30,+\nBob,25,-")).toEqual([
      { name: "Alice", age: 30, active: true },
      { name: "Bob", age: 25, active: false },
    ]);
  });

  it("parses table with nested values", () => {
    expect(parse("name,addr\nAlice,(city:NYC)\nBob,(city:LA)")).toEqual([
      { name: "Alice", addr: { city: "NYC" } },
      { name: "Bob", addr: { city: "LA" } },
    ]);
  });

  it("parses table with null placeholders", () => {
    expect(parse("a,b\n1,~\n~,2")).toEqual([
      { a: 1, b: null },
      { a: null, b: 2 },
    ]);
  });

  it("rejects single-line table (no data rows)", () => {
    expect(() => parse("name,age")).toThrow();
  });

  it("rejects row with wrong field count", () => {
    expect(() => parse("a,b\n1,2,3")).toThrow();
  });

  it("handles trailing newline", () => {
    expect(parse("a,b\n1,2\n")).toEqual([{ a: 1, b: 2 }]);
  });

  it("parses table with arrays in cells", () => {
    expect(parse("name,tags\nAlice,[a,b]\nBob,[c]")).toEqual([
      { name: "Alice", tags: ["a", "b"] },
      { name: "Bob", tags: ["c"] },
    ]);
  });
});

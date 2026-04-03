import { describe, it, expect } from "vitest";
import { Lexer } from "../src/lexer.js";
import { TokenType } from "../src/types.js";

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

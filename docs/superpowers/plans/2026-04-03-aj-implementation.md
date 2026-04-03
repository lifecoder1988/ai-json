# AJ Format Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript parser and serializer for the AJ data format — a token-efficient alternative to JSON.

**Architecture:** Lexer tokenizes input into a stream (strings, numbers, booleans, null, delimiters). Parser consumes tokens to produce JS values, with table-mode detection based on first character. Stringify serializes JS values back to AJ, auto-detecting table mode for homogeneous object arrays.

**Tech Stack:** TypeScript, tsup (bundling), Vitest (testing)

**Spec:** `docs/superpowers/specs/2026-04-03-aj-format-design.md`

---

## Chunk 1: Project Setup & Types

### Task 1: Project scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `tsup.config.ts`

- [ ] **Step 1: Initialize package.json**

```bash
cd /Users/joe/code/ai-json
npm init -y
```

Then edit `package.json`:

```json
{
  "name": "ai-json",
  "version": "0.1.0",
  "description": "AJ format: token-efficient JSON alternative for AI",
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "require": "./dist/index.cjs",
      "types": "./dist/index.d.ts"
    }
  },
  "files": ["dist"],
  "scripts": {
    "build": "tsup",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "license": "MIT"
}
```

- [ ] **Step 2: Install dev dependencies**

```bash
npm install -D typescript vitest tsup
```

- [ ] **Step 3: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "declaration": true,
    "strict": true,
    "outDir": "dist",
    "rootDir": "src",
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

- [ ] **Step 4: Create tsup.config.ts**

```ts
import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["cjs", "esm"],
  dts: true,
  clean: true,
});
```

- [ ] **Step 5: Create vitest.config.ts**

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
```

- [ ] **Step 6: Create .gitignore**

```
node_modules
dist
```

- [ ] **Step 7: Commit**

```bash
git add package.json tsconfig.json tsup.config.ts vitest.config.ts .gitignore package-lock.json
git commit -m "chore: initialize project with TypeScript, Vitest, tsup"
```

---

### Task 2: Token types and shared types

**Files:**
- Create: `src/types.ts`

- [ ] **Step 1: Define token types**

```ts
export enum TokenType {
  // Delimiters
  LParen = "LParen",       // (
  RParen = "RParen",       // )
  LBracket = "LBracket",   // [
  RBracket = "RBracket",   // ]
  Comma = "Comma",         // ,
  Colon = "Colon",         // :

  // Values
  String = "String",       // bare or quoted string (value already unescaped)
  Number = "Number",       // numeric literal
  Boolean = "Boolean",     // + or -
  Null = "Null",           // ~

  // Structure
  Newline = "Newline",     // \n or \r\n (only emitted in table mode)
  EOF = "EOF",
}

export interface Token {
  type: TokenType;
  value: string | number | boolean | null;
  pos: number; // byte offset for error messages
}

export class AJSyntaxError extends Error {
  constructor(message: string, public pos: number) {
    super(`AJ syntax error at position ${pos}: ${message}`);
    this.name = "AJSyntaxError";
  }
}
```

- [ ] **Step 2: Create src/index.ts stub**

```ts
export { AJSyntaxError } from "./types.js";

export function parse(input: string): unknown {
  throw new Error("Not implemented");
}

export function stringify(value: unknown): string {
  throw new Error("Not implemented");
}
```

- [ ] **Step 3: Verify build works**

```bash
npx tsup
```

Expected: Build succeeds, `dist/` contains `index.js`, `index.cjs`, `index.d.ts`.

- [ ] **Step 4: Commit**

```bash
git add src/types.ts src/index.ts
git commit -m "feat: add token types and public API stubs"
```

---

## Chunk 2: Lexer

### Task 3: Lexer — basic tokens (delimiters, booleans, null)

**Files:**
- Create: `src/lexer.ts`
- Create: `tests/parse.test.ts`

- [ ] **Step 1: Write failing tests for basic lexer tokens**

Create `tests/parse.test.ts`:

```ts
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
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx vitest run tests/parse.test.ts
```

Expected: FAIL — `Lexer` not found.

- [ ] **Step 3: Implement Lexer class with delimiters, boolean, null**

Create `src/lexer.ts`:

```ts
import { Token, TokenType, AJSyntaxError } from "./types.js";

const DELIMITERS: Record<string, TokenType> = {
  "(": TokenType.LParen,
  ")": TokenType.RParen,
  "[": TokenType.LBracket,
  "]": TokenType.RBracket,
  ",": TokenType.Comma,
  ":": TokenType.Colon,
};

// Characters that terminate a bare token
const BOUNDARY = new Set([",", ":", "(", ")", "[", "]", "\n", "\r"]);

export class Lexer {
  private pos = 0;
  /** When true, newlines are emitted as Newline tokens (for table mode). */
  emitNewlines = false;

  constructor(private input: string) {}

  peek(): string | undefined {
    return this.input[this.pos];
  }

  next(): Token {
    // Skip \r\n → treat as \n
    if (this.pos < this.input.length) {
      if (this.emitNewlines) {
        if (this.input[this.pos] === "\n" || this.input[this.pos] === "\r") {
          const start = this.pos;
          if (this.input[this.pos] === "\r") this.pos++;
          if (this.input[this.pos] === "\n") this.pos++;
          return { type: TokenType.Newline, value: "\n", pos: start };
        }
      }
    }

    if (this.pos >= this.input.length) {
      return { type: TokenType.EOF, value: null, pos: this.pos };
    }

    const ch = this.input[this.pos];

    // Delimiters
    if (ch in DELIMITERS) {
      this.pos++;
      return { type: DELIMITERS[ch], value: ch, pos: this.pos - 1 };
    }

    // Quoted string
    if (ch === "'") {
      return this.readQuotedString();
    }

    // Bare token — read until boundary
    return this.readBareToken();
  }

  private readQuotedString(): Token {
    const start = this.pos;

    // Check for triple quote
    if (this.input.slice(this.pos, this.pos + 3) === "'''") {
      return this.readTripleQuotedString(start);
    }

    this.pos++; // skip opening '
    let value = "";
    while (this.pos < this.input.length) {
      const ch = this.input[this.pos];
      if (ch === "\\") {
        this.pos++;
        if (this.pos >= this.input.length) {
          throw new AJSyntaxError("Unexpected end of input in escape", this.pos);
        }
        const esc = this.input[this.pos];
        if (esc === "'") value += "'";
        else if (esc === "\\") value += "\\";
        else if (esc === "n") value += "\n";
        else if (esc === "t") value += "\t";
        else throw new AJSyntaxError(`Invalid escape \\${esc}`, this.pos);
        this.pos++;
      } else if (ch === "'") {
        this.pos++; // skip closing '
        return { type: TokenType.String, value, pos: start };
      } else {
        value += ch;
        this.pos++;
      }
    }
    throw new AJSyntaxError("Unterminated string", start);
  }

  private readTripleQuotedString(start: number): Token {
    this.pos += 3; // skip opening '''
    let value = "";
    while (this.pos < this.input.length) {
      if (this.input.slice(this.pos, this.pos + 3) === "'''") {
        this.pos += 3;
        return { type: TokenType.String, value, pos: start };
      }
      value += this.input[this.pos];
      this.pos++;
    }
    throw new AJSyntaxError("Unterminated triple-quoted string", start);
  }

  private readBareToken(): Token {
    const start = this.pos;
    let raw = "";
    while (this.pos < this.input.length) {
      const ch = this.input[this.pos];
      if (BOUNDARY.has(ch) || ch in DELIMITERS || ch === "'" || ch === " ") break;
      raw += ch;
      this.pos++;
    }

    if (raw === "") {
      throw new AJSyntaxError(`Unexpected character '${this.input[this.pos]}'`, this.pos);
    }

    // ~ → null
    if (raw === "~") {
      return { type: TokenType.Null, value: null, pos: start };
    }

    // + or - as complete token → boolean
    if (raw === "+") {
      return { type: TokenType.Boolean, value: true, pos: start };
    }
    if (raw === "-") {
      return { type: TokenType.Boolean, value: false, pos: start };
    }

    // Try number
    const num = this.tryParseNumber(raw);
    if (num !== undefined) {
      return { type: TokenType.Number, value: num, pos: start };
    }

    // Bare string
    return { type: TokenType.String, value: raw, pos: start };
  }

  private tryParseNumber(raw: string): number | undefined {
    // Must fully match: [-] digits [. digits] [(e|E) [+|-] digits]
    const re = /^-?[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]+)?$/;
    if (!re.test(raw)) return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n)) return undefined;
    return n;
  }
}
```

- [ ] **Step 4: Run tests**

```bash
npx vitest run tests/parse.test.ts
```

Expected: All 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lexer.ts tests/parse.test.ts
git commit -m "feat: implement lexer with delimiters, booleans, null, strings, numbers"
```

---

### Task 4: Lexer — numbers, strings, edge cases

**Files:**
- Modify: `tests/parse.test.ts`

- [ ] **Step 1: Write failing tests for numbers and strings**

Append to the `describe("Lexer")` block in `tests/parse.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests**

```bash
npx vitest run tests/parse.test.ts
```

Expected: All tests PASS (lexer already handles these cases).

- [ ] **Step 3: Commit**

```bash
git add tests/parse.test.ts
git commit -m "test: add lexer tests for numbers, strings, edge cases"
```

---

## Chunk 3: Parser

### Task 5: Parser — objects and arrays

**Files:**
- Create: `src/parser.ts`
- Modify: `tests/parse.test.ts`

- [ ] **Step 1: Write failing tests for parsing objects and arrays**

Append to `tests/parse.test.ts`:

```ts
import { parse } from "../src/index.js";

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
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/parse.test.ts
```

Expected: FAIL — `parse` throws "Not implemented".

- [ ] **Step 3: Implement Parser**

Create `src/parser.ts`:

```ts
import { Lexer } from "./lexer.js";
import { Token, TokenType, AJSyntaxError } from "./types.js";

export class Parser {
  private lexer: Lexer;
  private current: Token;
  private input: string;

  constructor(input: string) {
    this.input = input;
    this.lexer = new Lexer(input);
    this.current = this.lexer.next();
  }

  parse(): unknown {
    if (this.current.type === TokenType.LParen) {
      const result = this.parseObject();
      this.expect(TokenType.EOF);
      return result;
    }
    if (this.current.type === TokenType.LBracket) {
      const result = this.parseArray();
      this.expect(TokenType.EOF);
      return result;
    }
    // Table mode — re-create lexer with newline emission
    return this.parseTable();
  }

  private parseObject(): Record<string, unknown> {
    this.expect(TokenType.LParen);
    const obj: Record<string, unknown> = {};
    if (this.current.type === TokenType.RParen) {
      this.advance();
      return obj;
    }
    this.parsePair(obj);
    while (this.current.type === TokenType.Comma) {
      this.advance();
      this.parsePair(obj);
    }
    this.expect(TokenType.RParen);
    return obj;
  }

  private parsePair(obj: Record<string, unknown>): void {
    const key = this.parseKey();
    if (key in obj) {
      throw new AJSyntaxError(`Duplicate key '${key}'`, this.current.pos);
    }
    this.expect(TokenType.Colon);
    obj[key] = this.parseValue();
  }

  private parseKey(): string {
    const tok = this.current;
    // Keys are always strings. The lexer may produce Boolean/Null/Number tokens
    // for bare keys like ~, +, -, 42. We must use the raw token string, not the
    // parsed value, to preserve the key identity.
    if (tok.type === TokenType.String) {
      this.advance();
      return tok.value as string;
    }
    if (
      tok.type === TokenType.Number ||
      tok.type === TokenType.Boolean ||
      tok.type === TokenType.Null
    ) {
      // Reconstruct the original text: + → "+", - → "-", ~ → "~", 42 → "42"
      this.advance();
      if (tok.type === TokenType.Boolean) return tok.value ? "+" : "-";
      if (tok.type === TokenType.Null) return "~";
      return String(tok.value);
    }
    throw new AJSyntaxError(`Expected key, got ${tok.type}`, tok.pos);
  }

  private parseArray(): unknown[] {
    this.expect(TokenType.LBracket);
    const arr: unknown[] = [];
    if (this.current.type === TokenType.RBracket) {
      this.advance();
      return arr;
    }
    arr.push(this.parseValue());
    while (this.current.type === TokenType.Comma) {
      this.advance();
      arr.push(this.parseValue());
    }
    this.expect(TokenType.RBracket);
    return arr;
  }

  parseValue(): unknown {
    const tok = this.current;
    switch (tok.type) {
      case TokenType.String:
      case TokenType.Number:
      case TokenType.Boolean:
        this.advance();
        return tok.value;
      case TokenType.Null:
        this.advance();
        return null;
      case TokenType.LParen:
        return this.parseObject();
      case TokenType.LBracket:
        return this.parseArray();
      default:
        throw new AJSyntaxError(`Unexpected token ${tok.type}`, tok.pos);
    }
  }

  private parseTable(): unknown[] {
    // Re-create lexer with newline emission enabled
    this.lexer = new Lexer(this.input);
    this.lexer.emitNewlines = true;
    this.current = this.lexer.next();

    // Parse header row — keys
    const keys: string[] = [];
    keys.push(this.parseKey());
    while (this.current.type === TokenType.Comma) {
      this.advance();
      keys.push(this.parseKey());
    }

    // Must have at least one data row
    if (this.current.type === TokenType.EOF) {
      throw new AJSyntaxError("Table requires at least one data row", this.current.pos);
    }
    this.expect(TokenType.Newline);

    // Parse data rows
    const rows: Record<string, unknown>[] = [];
    while (this.current.type !== TokenType.EOF) {
      // Allow one trailing newline at end
      if (this.current.type === TokenType.Newline) {
        this.advance();
        if (this.current.type === TokenType.EOF) break;
        throw new AJSyntaxError("Empty rows are not allowed", this.current.pos);
      }
      const row: Record<string, unknown> = {};
      for (let i = 0; i < keys.length; i++) {
        if (i > 0) this.expect(TokenType.Comma);
        row[keys[i]] = this.parseValue();
      }
      rows.push(row);
      // Expect newline or EOF after row
      if (this.current.type === TokenType.Newline) {
        this.advance();
      } else if (this.current.type !== TokenType.EOF) {
        throw new AJSyntaxError(
          `Row has more fields than header (expected ${keys.length})`,
          this.current.pos
        );
      }
    }
    return rows;
  }

  private advance(): Token {
    const prev = this.current;
    this.current = this.lexer.next();
    return prev;
  }

  private expect(type: TokenType): Token {
    if (this.current.type !== type) {
      throw new AJSyntaxError(
        `Expected ${type}, got ${this.current.type}`,
        this.current.pos
      );
    }
    return this.advance();
  }
}
```

- [ ] **Step 4: Wire up parse() in index.ts**

Update `src/index.ts`:

```ts
export { AJSyntaxError } from "./types.js";
import { Parser } from "./parser.js";

export function parse(input: string): unknown {
  return new Parser(input).parse();
}

export function stringify(value: unknown): string {
  throw new Error("Not implemented");
}
```

- [ ] **Step 5: Run tests**

```bash
npx vitest run tests/parse.test.ts
```

Expected: All object/array tests PASS. Table tests (if any) still fail.

- [ ] **Step 6: Commit**

```bash
git add src/parser.ts src/index.ts tests/parse.test.ts
git commit -m "feat: implement parser for objects and arrays"
```

---

### Task 6: Parser — table mode tests

**Files:**
- Modify: `tests/parse.test.ts`

Table mode parsing is already implemented in Task 5's `Parser` class. This task adds targeted tests.

- [ ] **Step 1: Write table mode tests**

Append to the `describe("parse")` block:

```ts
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
```

- [ ] **Step 2: Run tests**

```bash
npx vitest run tests/parse.test.ts
```

Expected: All tests PASS (table mode already implemented in Task 5).

- [ ] **Step 3: Commit**

```bash
git add tests/parse.test.ts
git commit -m "test: add table mode parser tests"
```

---

## Chunk 4: Stringify

### Task 7: Stringify — basic values, objects, arrays

**Files:**
- Create: `src/stringify.ts`
- Create: `tests/stringify.test.ts`

- [ ] **Step 1: Write failing tests**

Create `tests/stringify.test.ts`:

```ts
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
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run tests/stringify.test.ts
```

Expected: FAIL — `stringify` throws "Not implemented".

- [ ] **Step 3: Implement stringify**

Create `src/stringify.ts`:

```ts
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
  if (typeof value === "number") return String(value);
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
```

- [ ] **Step 4: Wire up stringify in index.ts**

Update `src/index.ts`:

```ts
export { AJSyntaxError } from "./types.js";
import { Parser } from "./parser.js";
import { stringifyValue } from "./stringify.js";

export function parse(input: string): unknown {
  return new Parser(input).parse();
}

export function stringify(value: unknown): string {
  return stringifyValue(value);
}
```

- [ ] **Step 5: Run tests**

```bash
npx vitest run tests/stringify.test.ts
```

Expected: All tests PASS.

- [ ] **Step 6: Commit**

```bash
git add src/stringify.ts src/index.ts tests/stringify.test.ts
git commit -m "feat: implement stringify for all value types"
```

---

### Task 8: Stringify — table mode

**Files:**
- Modify: `tests/stringify.test.ts`

- [ ] **Step 1: Write failing tests for table mode stringify**

Append to the `describe("stringify")` block:

```ts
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
```

- [ ] **Step 2: Run tests**

```bash
npx vitest run tests/stringify.test.ts
```

Expected: All tests PASS (table mode already implemented in Task 7).

- [ ] **Step 3: Commit**

```bash
git add tests/stringify.test.ts
git commit -m "test: add table mode stringify tests"
```

---

## Chunk 5: Roundtrip Tests & Final Polish

### Task 9: Roundtrip tests

**Files:**
- Create: `tests/roundtrip.test.ts`

- [ ] **Step 1: Write roundtrip tests**

Create `tests/roundtrip.test.ts`:

```ts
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
```

- [ ] **Step 2: Run all tests**

```bash
npx vitest run
```

Expected: All tests across all test files PASS.

- [ ] **Step 3: Commit**

```bash
git add tests/roundtrip.test.ts
git commit -m "test: add roundtrip parse/stringify tests"
```

---

### Task 10: Build verification and final commit

**Files:**
- No new files

- [ ] **Step 1: Run full build**

```bash
npx tsup
```

Expected: Build succeeds, `dist/` contains `index.js`, `index.cjs`, `index.d.ts`.

- [ ] **Step 2: Run full test suite**

```bash
npx vitest run
```

Expected: All tests PASS.

- [ ] **Step 3: Verify exports work**

```bash
node -e "const {parse, stringify} = require('./dist/index.cjs'); console.log(stringify([{a:1,b:2},{a:3,b:4}])); console.log(JSON.stringify(parse('a,b\n1,2\n3,4')));"
```

Expected output:
```
a,b
1,2
3,4
[{"a":1,"b":2},{"a":3,"b":4}]
```

- [ ] **Step 4: Final commit if any changes needed**

```bash
git status
```

If clean, done. If changes, commit with appropriate message.

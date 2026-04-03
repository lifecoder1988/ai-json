# AJ (AI JSON) Format Design Spec

## Overview

AJ is a data serialization format designed to replace JSON for AI communication. It provides the same expressive power as JSON while minimizing token usage through eliminating redundancy — especially repeated keys in object arrays.

**Goals:**
- Full JSON-equivalent expressiveness (objects, arrays, nesting, all types)
- Maximum token compression (target: 40-60% reduction vs JSON)
- Universal use: AI-to-AI, human-to-AI, AI-to-human
- TS reference implementation (parser + serializer) published as `ai-json` npm package

**Non-goals:**
- Human readability as primary concern (compression is king)
- Features beyond JSON (no comments, no schema, no references)

## File Extension

`.aj`

## Basic Types

| JSON | AJ | Notes |
|------|-----|-------|
| `"hello"` | `hello` | Unquoted string |
| `"hello world"` | `'hello world'` | Single-quoted when contains special chars |
| `42` | `42` | Numbers unchanged |
| `3.14` | `3.14` | Floats unchanged |
| `true` | `+` | Single char |
| `false` | `-` | Single char |
| `null` | `~` | Single char |
| `""` | `''` | Empty string |

**Parse priority:** `~` (null) → `+`/`-` as complete token (boolean) → number pattern → quoted string → bare string.

**Token boundary:** A value token ends at `,` `:` `(` `)` `[` `]` newline or end-of-input. `+` and `-` are boolean only when they are the entire token between boundaries. `-3` is the number -3, not boolean-then-3. `+3` is a bare string (only `-` is a valid number sign).

**Number matching:** A value is a number only if it fully matches the number production. Partial matches like `1e` or `1.2.3` are bare strings, not parse errors. `NaN`, `Infinity`, and `-Infinity` are not numbers (same as JSON); they are bare strings.

## Object Syntax

Wrapped in `()`, key-value pairs joined by `,`, key and value separated by `:` (no space).

```
(name:Alice,age:30,active:+)
```

Nesting:

```
(name:Alice,addr:(city:NYC,zip:10001),tags:[dev,ai])
```

Empty object: `()`

## Array Syntax

Wrapped in `[]`, values joined by `,`.

```
[1,2,3]
[hello,world]
[+,-,~]
```

Empty array: `[]`

Mixed types:

```
[1,hello,(name:Alice),+]
```

## Table Mode (Core Innovation)

When an array contains homogeneous objects (same keys), use table mode: first line declares keys, subsequent lines are positional values.

```
name,age,active
Alice,30,+
Bob,25,-
Charlie,28,+
```

Equivalent JSON:

```json
[
  {"name":"Alice","age":30,"active":true},
  {"name":"Bob","age":25,"active":false},
  {"name":"Charlie","age":28,"active":true}
]
```

### Nesting in Table Cells

Cells can contain `()` or `[]`:

```
name,age,addr,tags
Alice,30,(city:NYC,zip:10001),[dev,ai]
Bob,25,(city:LA,zip:90001),[ops]
```

**Cell delimiter rule:** In table rows, commas inside matched `()` or `[]` pairs are part of the cell value, not field separators. The parser must track bracket/parenthesis depth.

**Multi-line strings in table cells:** Not allowed. Use `\n` escape sequences inside single-quoted strings instead: `'line1\nline2'`. Multi-line triple-quote syntax (`'''...'''`) is only valid outside table mode.

### Missing Values

Use `~` as placeholder for null/missing fields.

### Row Width

Every row must have exactly the same number of fields as the header. Mismatch is a parse error.

A trailing newline at end-of-input is allowed and ignored (does not create an empty row).

## Top-Level Structure

An AJ document's top level is one of:

1. **Table mode** — starts with a bare header line (most common)
2. **Object** — starts with `(`
3. **Array** — starts with `[`

Parser determines mode from the first character: `(` → object, `[` → array, otherwise → table mode.

**Table mode constraints:**
- A table requires at least a header line AND one data row (2+ lines). A single line of bare text is a parse error.
- Table mode is the only top-level form that uses newlines as structural delimiters.

Top-level primitive values (bare string, number, boolean, null) are not supported.

## Escaping Rules

### When to Quote

Values require single quotes when they contain:

- `,` `)` `(` `]` `[` `:` `'` `\` space or newlines
- When the value is `+`, `-`, or `~` but intended as a string
- When the value is a number pattern but intended as a string
- Empty string

### Escape Sequences (inside single quotes)

- `\'` — literal single quote
- `\\` — literal backslash
- `\n` — newline
- `\t` — tab

### Multi-line Strings

Triple single quotes:

```
(content:'''
This is a
multi-line string
''')
```

A string containing the literal sequence `'''` cannot use triple-quote syntax; use single-quote syntax with `\'` escapes instead: `'contains \'\'\'three quotes'`.

### Key Quoting

Keys follow the same quoting rules as values, except keys are never parsed as boolean/number/null — a bare key is always a string. Keys only need quoting when they contain special characters (`,` `:` `(` `)` `[` `]` `'` `\` or newlines):

```
('key:with:colons':val,'has,comma':1)
```

Keys like `my-key` and `a.b` do NOT need quoting (neither `-` nor `.` are special characters).

## Whitespace

AJ is whitespace-sensitive. No insignificant whitespace is permitted between tokens. `(name:Alice,age:30)` is valid; `( name : Alice , age : 30 )` is not. In table mode, newlines are structural row separators. Spaces within bare strings are not allowed (use single quotes).

## Unicode

Bare strings and quoted strings may contain any Unicode character (except the excluded special characters for bare strings). Control characters (U+0000 through U+001F) other than those representable by `\n` and `\t` are not allowed in bare strings and must be escaped in quoted strings. `\uXXXX` Unicode escapes are not supported — use literal UTF-8 characters directly (same as most modern JSON usage).

## Formal Grammar (EBNF)

```ebnf
document     = table | object | array

table        = header newline row { newline row }
header       = key { "," key }
row          = value { "," value }

object       = "(" [ pair { "," pair } ] ")"
pair         = key ":" value

array        = "[" [ value { "," value } ] "]"

key          = bare_string | quoted_string

value        = number | boolean | null | quoted_string
             | bare_string | object | array

bare_string  = bare_char { bare_char }
bare_char    = (* any char except , : ( ) [ ] ' \ newline space
                and control chars U+0000-U+001F *)

quoted_string = "'" { sq_char | escape } "'"
              | "'''" { tq_char } "'''"

sq_char      = (* any char except ' and \ *)
tq_char      = (* any char except the sequence ''' *)

escape       = "\'" | "\\" | "\n" | "\t"

number       = [ "-" ] digits [ "." digits ] [ ("e"|"E") ["+"|"-"] digits ]
digits       = digit { digit }
digit        = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9"

boolean      = "+" | "-"    (* only when entire token between delimiters *)

null         = "~"

newline      = LF | CRLF
```

## Unsupported JSON Features (Intentional)

- **Duplicate keys** — JSON spec allows but discourages; AJ rejects
- **Top-level primitives** — must be object, array, or table

## Token Savings Example

Typical API response:

**JSON (~140 tokens):**
```json
[{"id":1,"name":"Alice Wang","email":"alice@example.com","role":"admin","active":true},{"id":2,"name":"Bob Li","email":"bob@example.com","role":"user","active":false},{"id":3,"name":"Charlie Chen","email":"cc@example.com","role":"user","active":true}]
```

**AJ (~70 tokens):**
```
id,name,email,role,active
1,'Alice Wang',alice@example.com,admin,+
2,'Bob Li',bob@example.com,user,-
3,'Charlie Chen',cc@example.com,user,+
```

~50% reduction. Scales better with more rows.

## Reference Implementation

### Package: `ai-json` (npm)

### Public API

```ts
function parse(input: string): unknown
function stringify(value: unknown): string
```

`stringify` auto-detects data shape:
- Array of 2+ objects with identical key sets (order-independent) → table mode
- Array with 1 object or 0 elements → `[]` with inline `()` syntax
- Otherwise → `()` / `[]` syntax

### Architecture

```
src/
├── index.ts          # Exports parse() and stringify()
├── lexer.ts          # Text → token stream
├── parser.ts         # Token stream → JS value
├── stringify.ts      # JS value → AJ text
└── types.ts          # Token types, AST node definitions
tests/
├── parse.test.ts
├── stringify.test.ts
└── roundtrip.test.ts
```

### Toolchain

- TypeScript + tsup (bundling)
- Vitest (testing)

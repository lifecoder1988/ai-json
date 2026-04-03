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

### Missing Values

Use `~` as placeholder for null/missing fields.

### Row Width

Every row must have exactly the same number of fields as the header. Mismatch is a parse error.

## Top-Level Structure

An AJ document's top level is one of:

1. **Table mode** — starts with a bare header line (most common)
2. **Object** — starts with `(`
3. **Array** — starts with `[`

Parser determines mode from the first character.

Top-level primitive values (bare string, number, boolean, null) are not supported.

## Escaping Rules

### When to Quote

Values require single quotes when they contain:

- `,` `)` `(` `]` `[` `:` `'` `\` or newlines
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

### Key Quoting

Keys can also be quoted when they contain special characters:

```
('my-key':val,'a.b':1)
```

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

bare_string  = (* chars excluding , : ( ) [ ] ' \ and newlines,
                and not matching number / boolean / null patterns *)

quoted_string = "'" { char | escape } "'"
              | "'''" { any_char } "'''"

escape       = "\'" | "\\" | "\n" | "\t"

number       = [ "-" ] digits [ "." digits ] [ ("e"|"E") ["+"|"-"] digits ]
digits       = digit { digit }

boolean      = "+" | "-"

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
- Array of objects with identical keys → table mode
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

# ai-json

Token-efficient JSON alternative designed for AI communication. Same expressiveness as JSON, ~50% fewer tokens.

## Install

```bash
npm install ai-json
```

## Usage

```typescript
import { parse, stringify } from 'ai-json';

// Parse AJ → JS
parse('(name:Alice,age:30,active:+)')
// → { name: "Alice", age: 30, active: true }

// Stringify JS → AJ
stringify({ name: "Alice", age: 30, active: true })
// → "(name:Alice,age:30,active:+)"
```

## Syntax

| JSON | AJ | Notes |
|------|-----|-------|
| `{ "k": "v" }` | `(k:v)` | Objects use `()` |
| `["a", "b"]` | `[a,b]` | Arrays use `[]` |
| `true` / `false` | `+` / `-` | Single-char booleans |
| `null` | `~` | Tilde |
| `"hello"` | `hello` | Bare strings when no special chars |
| `"hello world"` | `'hello world'` | Single-quote when needed |
| `42`, `-3.14` | `42`, `-3.14` | Numbers unchanged |

### Quoting Rules

Strings need single quotes when they contain: `, : ( ) [ ] ' \ space \n \r \t`

Values that look like other types (`+`, `-`, `~`, numbers, empty string) also need quoting.

Escape sequences inside single quotes: `\'` `\\` `\n` `\r` `\t`

Triple quotes (`'''...'''`) for strings with many escapes — no escape processing inside.

### Table Mode

Arrays of 2+ objects with identical keys automatically use CSV-like table format:

```
name,age,active
Alice,30,+
Bob,25,-
Charlie,28,+
```

Equivalent JSON:

```json
[
  {"name": "Alice", "age": 30, "active": true},
  {"name": "Bob", "age": 25, "active": false},
  {"name": "Charlie", "age": 28, "active": true}
]
```

This is where the biggest token savings come from — no repeated keys.

### Nesting

```
(user:(name:Alice,addr:(city:NYC,zip:10001)),tags:[dev,ai])
```

Table cells can contain nested objects and arrays:

```
name,tags,addr
Alice,[dev,ai],(city:NYC)
Bob,[ops],(city:LA)
```

## Error Handling

```typescript
import { parse, AJSyntaxError } from 'ai-json';

try {
  parse('(invalid');
} catch (e) {
  if (e instanceof AJSyntaxError) {
    console.log(e.message); // "AJ syntax error at position 8: Expected RParen, got EOF"
    console.log(e.pos);     // byte offset
  }
}
```

## Constraints

- Top-level value must be an object or array (no bare primitives)
- `NaN` and `Infinity` cannot be stringified
- Duplicate keys throw `AJSyntaxError`
- Table mode requires at least one data row
- No insignificant whitespace between tokens

## Token Savings

Typical API response comparison:

**JSON (~140 tokens):**
```json
[{"id":1,"name":"Alice Wang","email":"alice@example.com","role":"admin","active":true},{"id":2,"name":"Bob Li","email":"bob@example.com","role":"user","active":false}]
```

**AJ (~70 tokens):**
```
id,name,email,role,active
1,'Alice Wang',alice@example.com,admin,+
2,'Bob Li',bob@example.com,user,-
```

~50% reduction. Scales better with more rows.

## Development

```bash
npm run build       # Build with tsup
npm test            # Run tests
npm run test:watch  # Watch mode
```

## License

MIT

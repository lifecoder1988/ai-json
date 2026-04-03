#!/usr/bin/env npx tsx
/**
 * Generate a complete Claude Code skill package for ai-json.
 *
 * Output structure:
 *   <output-dir>/
 *     SKILL.md           — main skill (generated from template + source code)
 *     SKILL.md.tmpl      — template source
 *     bin/
 *       aj-validate.sh   — hook script: validate AJ syntax in files
 *     conductor.json     — lifecycle hooks (setup/archive)
 *
 * Usage:
 *   npx tsx scripts/generate-skill.ts [--output <dir>]
 *   Default output: ./dist/skill/
 *
 * Re-run after code changes to keep the skill in sync with the library.
 */

import { readFileSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");

// ─── Helpers ──────────────────────────────────────────────

function read(relPath: string): string {
  return readFileSync(join(ROOT, relPath), "utf-8");
}

function getPackageInfo(): { name: string; version: string; description: string } {
  return JSON.parse(read("package.json"));
}

// ─── Extract live info from source ────────────────────────

function extractSyntaxTable(): string {
  const lexer = read("src/lexer.ts");
  const stringify = read("src/stringify.ts");

  // Extract special chars that require quoting
  // Use [\s\S]*? because the set contains "]" as a literal character
  const specialMatch = stringify.match(/new Set\(\[([\s\S]*?)\]\)/);
  const specials = specialMatch
    ? [...specialMatch[1].matchAll(/"([^"]*?)"/g)].map((m) => m[1])
    : [];

  // Extract escape sequences
  const escapes: Array<{ seq: string; char: string }> = [];
  const escRegex = /else if \(esc === "(\w)"\) value \+= "([^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = escRegex.exec(lexer)) !== null) {
    escapes.push({ seq: `\\${m[1]}`, char: m[2] === "\\n" ? "Newline" : m[2] === "\\t" ? "Tab" : m[2] === "\\r" ? "CR" : m[2] });
  }

  // Extract bare token → type mapping
  const bareTokens: Array<{ raw: string; type: string }> = [];
  const bareRegex = /if \(raw === "([^"]+)"\)\s*\{?\s*return \{ type: TokenType\.(\w+)/g;
  while ((m = bareRegex.exec(lexer)) !== null) {
    bareTokens.push({ raw: m[1], type: m[2] });
  }

  return JSON.stringify({ specials, escapes, bareTokens }, null, 2);
}

// ─── Template Placeholders ────────────────────────────────

const pkg = getPackageInfo();
const syntaxInfo = extractSyntaxTable();

const PLACEHOLDERS: Record<string, string> = {
  VERSION: pkg.version,
  SYNTAX_EXTRACT: syntaxInfo,
};

// ─── SKILL.md.tmpl (the template) ────────────────────────

const TMPL = `---
name: ai-json
version: {{VERSION}}
description: |
  AJ format: token-efficient JSON alternative for AI. Use when code imports 'ai-json',
  or when the user asks about AJ format, AJ parsing/stringifying, or token-efficient
  data serialization. Trigger on: import from 'ai-json', mentions of "AJ format",
  "ai-json", or working with .aj files.
allowed-tools:
  - Read
  - Edit
  - Write
  - Bash
  - Grep
  - Glob
---

# ai-json — AJ Format Skill

AJ (AI JSON) is a token-efficient JSON alternative designed for AI communication.
It reduces token count while remaining human-readable.

## Quick Reference

### API

\`\`\`typescript
import { parse, stringify, AJSyntaxError } from 'ai-json';

// Parse AJ string → JS value
const data = parse('(name:Alice,age:30)');
// → { name: "Alice", age: 30 }

// Stringify JS value → AJ string (top-level must be object or array)
const aj = stringify({ name: "Alice", age: 30 });
// → "(name:Alice,age:30)"
\`\`\`

### Syntax Cheat Sheet

| JSON | AJ | Notes |
|------|-----|-------|
| \`{ "k": "v" }\` | \`(k:v)\` | Objects use \`()\`, keys unquoted when possible |
| \`["a", "b"]\` | \`[a,b]\` | Arrays use \`[]\` |
| \`true\` / \`false\` | \`+\` / \`-\` | Single-char booleans |
| \`null\` | \`~\` | Tilde for null |
| \`"hello"\` | \`hello\` | Bare strings (no quotes needed if no special chars) |
| \`"hello world"\` | \`'hello world'\` | Single quotes when string has special chars |
| \`42\`, \`-3.14\` | \`42\`, \`-3.14\` | Numbers are the same |

### Special Characters Requiring Quoting

Strings containing these characters must be single-quoted: \`, : ( ) [ ] ' \\\\ space \\n \\r \\t\`

Strings that look like other types (\`+\`, \`-\`, \`~\`, numbers, empty string) must also be quoted as values.

### Escape Sequences (inside single quotes)

| Escape | Character |
|--------|-----------|
| \`\\\\'\` | Single quote |
| \`\\\\\\\\\` | Backslash |
| \`\\\\n\` | Newline |
| \`\\\\r\` | Carriage return |
| \`\\\\t\` | Tab |

### Triple-Quoted Strings

For strings with many quotes/escapes, use triple single quotes: \`'''content here'''\`
No escape processing inside triple quotes.

### Table Mode

When the top-level value is an array of 2+ objects with identical keys, AJ uses CSV-like table format:

\`\`\`
name,age
Alice,30
Bob,25
\`\`\`

Equivalent JSON:
\`\`\`json
[{"name": "Alice", "age": 30}, {"name": "Bob", "age": 25}]
\`\`\`

## Constraints

- **Top-level value must be an object or array** — scalars are not valid top-level AJ
- \`NaN\` and \`Infinity\` cannot be stringified (throws Error)
- Duplicate keys in objects throw \`AJSyntaxError\`
- Empty rows in table mode throw \`AJSyntaxError\`
- Table mode only activates at top level for 2+ objects with identical key sets

## Error Handling

\`\`\`typescript
import { parse, AJSyntaxError } from 'ai-json';

try {
  parse('(invalid');
} catch (e) {
  if (e instanceof AJSyntaxError) {
    console.log(e.message); // "AJ syntax error at position X: ..."
    console.log(e.pos);     // byte offset of error
  }
}
\`\`\`

## When Writing AJ by Hand

1. Use \`()\` for objects, \`[]\` for arrays
2. No spaces around \`:,\` separators — they waste tokens
3. Leave strings bare unless they contain special chars
4. Use \`+\`/\`-\`/\`~\` for boolean/null — saves tokens
5. For data tables, just write CSV with a header row

## Project Structure

\`\`\`
src/
  index.ts      — Public API: parse() and stringify()
  lexer.ts      — Tokenizer (bare tokens, quoted strings, triple-quotes)
  parser.ts     — Recursive descent parser (objects, arrays, tables)
  stringify.ts  — Serializer with auto table mode
  types.ts      — Token types and AJSyntaxError
tests/
  parse.test.ts
  stringify.test.ts
  roundtrip.test.ts
\`\`\`

## Dev Commands

\`\`\`bash
npm run build    # Build with tsup
npm test         # Run vitest
npm run test:watch
\`\`\`

## Auto-extracted Syntax Metadata

<!-- Used by tooling, not for human reading -->
<!-- {{SYNTAX_EXTRACT}} -->
`;

// ─── Resolve template ─────────────────────────────────────

function resolveTemplate(tmpl: string): string {
  return tmpl.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    if (key in PLACEHOLDERS) return PLACEHOLDERS[key];
    return match; // leave unresolved
  });
}

// ─── bin/aj-validate.sh ───────────────────────────────────

const VALIDATE_SCRIPT = `#!/usr/bin/env bash
# Validate that a file contains valid AJ syntax.
# Used as a hook script: bash \${CLAUDE_SKILL_DIR}/bin/aj-validate.sh <file>
#
# Exit 0 = valid, Exit 1 = invalid (prints error to stderr)

set -euo pipefail

FILE="\${1:-}"

if [ -z "$FILE" ]; then
  echo "Usage: aj-validate.sh <file>" >&2
  exit 1
fi

if [ ! -f "$FILE" ]; then
  echo "File not found: $FILE" >&2
  exit 1
fi

# Use node to validate via the ai-json library
node -e "
  const { parse } = require('ai-json');
  const fs = require('fs');
  try {
    parse(fs.readFileSync('$FILE', 'utf-8'));
    process.exit(0);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
"
`;

// ─── bin/aj-convert.sh ───────────────────────────────────

const CONVERT_SCRIPT = `#!/usr/bin/env bash
# Convert between JSON and AJ format.
# Usage:
#   aj-convert.sh --to-aj  <json-file>    # JSON → AJ
#   aj-convert.sh --to-json <aj-file>     # AJ → JSON
#
# Reads from stdin if no file argument given.

set -euo pipefail

MODE="\${1:-}"
FILE="\${2:-}"

if [ -z "$MODE" ]; then
  echo "Usage: aj-convert.sh --to-aj|--to-json [file]" >&2
  exit 1
fi

if [ -n "$FILE" ]; then
  INPUT=\$(cat "$FILE")
else
  INPUT=\$(cat)
fi

case "$MODE" in
  --to-aj)
    node -e "
      const { stringify } = require('ai-json');
      const data = JSON.parse(process.argv[1]);
      console.log(stringify(data));
    " "\$INPUT"
    ;;
  --to-json)
    node -e "
      const { parse } = require('ai-json');
      const data = parse(process.argv[1]);
      console.log(JSON.stringify(data, null, 2));
    " "\$INPUT"
    ;;
  *)
    echo "Unknown mode: $MODE. Use --to-aj or --to-json" >&2
    exit 1
    ;;
esac
`;

// ─── conductor.json ───────────────────────────────────────

const CONDUCTOR = {
  scripts: {
    setup: "npm install ai-json",
  },
};

// ─── Write output ─────────────────────────────────────────

const outputArg = process.argv.indexOf("--output");
const outputDir =
  outputArg !== -1 && process.argv[outputArg + 1]
    ? process.argv[outputArg + 1]
    : join(ROOT, "dist", "skill");

const binDir = join(outputDir, "bin");
mkdirSync(binDir, { recursive: true });

// 1. SKILL.md.tmpl
writeFileSync(join(outputDir, "SKILL.md.tmpl"), TMPL);

// 2. SKILL.md (resolved)
const resolved = `<!-- AUTO-GENERATED from SKILL.md.tmpl — do not edit directly -->\n<!-- Regenerate: npx tsx scripts/generate-skill.ts -->\n\n${resolveTemplate(TMPL)}`;
writeFileSync(join(outputDir, "SKILL.md"), resolved);

// 3. bin scripts
writeFileSync(join(binDir, "aj-validate.sh"), VALIDATE_SCRIPT);
chmodSync(join(binDir, "aj-validate.sh"), 0o755);

writeFileSync(join(binDir, "aj-convert.sh"), CONVERT_SCRIPT);
chmodSync(join(binDir, "aj-convert.sh"), 0o755);

// 4. conductor.json
writeFileSync(join(outputDir, "conductor.json"), JSON.stringify(CONDUCTOR, null, 2) + "\n");

console.log(`✓ Generated skill package: ${outputDir}/`);
console.log(`  SKILL.md.tmpl   — template source`);
console.log(`  SKILL.md        — resolved skill (auto-generated)`);
console.log(`  bin/aj-validate.sh  — AJ syntax validation hook`);
console.log(`  bin/aj-convert.sh   — JSON ↔ AJ converter`);
console.log(`  conductor.json  — lifecycle hooks`);
console.log();
console.log(`Install to Claude Code:`);
console.log(`  cp -r ${outputDir} ~/.claude/skills/ai-json`);

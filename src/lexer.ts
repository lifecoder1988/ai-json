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
        else if (esc === "r") value += "\r";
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
    const num = Lexer.tryParseNumber(raw);
    if (num !== undefined) {
      return { type: TokenType.Number, value: num, pos: start, raw };
    }

    // Bare string
    return { type: TokenType.String, value: raw, pos: start };
  }

  /** Exposed for parser to recover original key text from Number tokens. */
  static tryParseNumber(raw: string): number | undefined {
    // Must fully match: [-] digits [. digits] [(e|E) [+|-] digits]
    const re = /^-?[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]+)?$/;
    if (!re.test(raw)) return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n)) return undefined;
    return n;
  }
}

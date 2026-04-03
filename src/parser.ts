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
    if (tok.type === TokenType.String) {
      this.advance();
      return tok.value as string;
    }
    if (
      tok.type === TokenType.Number ||
      tok.type === TokenType.Boolean ||
      tok.type === TokenType.Null
    ) {
      this.advance();
      if (tok.type === TokenType.Boolean) return tok.value ? "+" : "-";
      if (tok.type === TokenType.Null) return "~";
      return tok.raw ?? String(tok.value);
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

  private parseValue(): unknown {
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
    this.lexer = new Lexer(this.input);
    this.lexer.emitNewlines = true;
    this.current = this.lexer.next();

    const keys: string[] = [];
    keys.push(this.parseKey());
    while (this.current.type === TokenType.Comma) {
      this.advance();
      keys.push(this.parseKey());
    }

    if (this.current.type === TokenType.EOF) {
      throw new AJSyntaxError("Table requires at least one data row", this.current.pos);
    }
    this.expect(TokenType.Newline);

    const rows: Record<string, unknown>[] = [];
    while (this.current.type !== TokenType.EOF) {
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

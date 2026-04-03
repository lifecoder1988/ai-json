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
  raw?: string; // original text for Number tokens (preserves leading zeros)
}

export class AJSyntaxError extends Error {
  constructor(message: string, public pos: number) {
    super(`AJ syntax error at position ${pos}: ${message}`);
    this.name = "AJSyntaxError";
  }
}

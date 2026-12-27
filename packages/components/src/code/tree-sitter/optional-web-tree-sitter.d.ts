declare module 'web-tree-sitter' {
  export class Language {
    static load(input: string | URL | Uint8Array): Promise<Language>;
  }

  export class Tree {
    delete(): void;
  }

  export class Parser {
    static init(moduleOptions?: Record<string, unknown>): Promise<void>;
    constructor();
    setLanguage(language: Language | null): this;
    parse(source: string, oldTree?: Tree | null): Tree | null;
    delete(): void;
  }
}

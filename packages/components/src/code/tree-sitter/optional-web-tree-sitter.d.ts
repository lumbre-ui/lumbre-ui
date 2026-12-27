declare module 'web-tree-sitter' {
  export interface Point {
    row: number;
    column: number;
  }

  export class Language {
    static load(input: string | URL | Uint8Array): Promise<Language>;
  }

  export class Node {
    readonly type: string;
    readonly text: string;
    readonly startIndex: number;
    readonly endIndex: number;
    readonly startPosition: Point;
    readonly endPosition: Point;
    readonly isNamed: boolean;
    readonly isError: boolean;
    readonly isMissing: boolean;
    readonly hasError: boolean;
    readonly children: Node[];
    readonly namedChildren: Node[];
    childForFieldName(name: string): Node | null;
  }

  export class Tree {
    readonly rootNode: Node;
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

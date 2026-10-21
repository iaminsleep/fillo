import ts from "typescript";

const SPOKEN = new Set(["aria-label", "title", "placeholder", "alt", "label"]);

const HAS_WORD = /\p{L}{2,}/u;

export interface JsxFinding {
  file: string;
  line: number;
  text: string;
}

export function hardcodedJsx(file: string, source: string): JsxFinding[] {
  if (!file.endsWith(".tsx")) return [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: JsxFinding[] = [];

  const at = (node: ts.Node) =>
    tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1;

  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node)) {
      const text = node.text.trim();
      if (text && HAS_WORD.test(text)) found.push({ file, line: at(node), text });
    }
    if (ts.isJsxAttribute(node) && SPOKEN.has(node.name.getText(tree))) {
      const value = node.initializer;
      if (value && ts.isStringLiteral(value) && HAS_WORD.test(value.text)) {
        found.push({ file, line: at(node), text: `${node.name.getText(tree)}="${value.text}"` });
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(tree);
  return found;
}

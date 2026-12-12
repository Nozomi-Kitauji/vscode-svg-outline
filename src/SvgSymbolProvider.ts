import {
  DocumentSymbol, Range, SymbolKind,
  type CancellationToken, type DocumentSymbolProvider, type TextDocument,
} from 'vscode';
import { SvgOutline, type OutlineNode } from './SvgOutline.js';

export class SvgSymbolProvider implements DocumentSymbolProvider {
  private readonly outline = new SvgOutline();

  provideDocumentSymbols(document: TextDocument, token: CancellationToken): DocumentSymbol[] {
    if (token.isCancellationRequested) return [];
    const roots = this.outline.parse(document.getText());
    const symbols: DocumentSymbol[] = [];
    // 迭代映射子树，深层分组也不占用递归调用栈。
    const pending: [OutlineNode[], DocumentSymbol[]][] = [[roots, symbols]];
    while (pending.length) {
      const [nodes, target] = pending.pop()!;
      for (const node of nodes) {
        const symbol = new DocumentSymbol(
          node.name, '', node.children.length ? SymbolKind.Module : SymbolKind.Object,
          new Range(document.positionAt(node.start), document.positionAt(node.end)),
          new Range(document.positionAt(node.selectionStart), document.positionAt(node.selectionEnd)),
        );
        target.push(symbol);
        if (node.children.length) pending.push([node.children, symbol.children]);
      }
    }
    return symbols;
  }
}

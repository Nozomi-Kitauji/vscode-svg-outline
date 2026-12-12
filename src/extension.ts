import { languages, window, type ExtensionContext } from 'vscode';
import { SvgBadge } from './SvgBadge.js';
import { SvgSymbolProvider } from './SvgSymbolProvider.js';

export function activate(context: ExtensionContext): void {
  context.subscriptions.push(
    window.registerFileDecorationProvider(new SvgBadge()),
    languages.registerDocumentSymbolProvider(
      { pattern: '**/*.[sS][vV][gG]' },
      new SvgSymbolProvider(),
    ),
  );
}

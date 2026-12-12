import { window, type ExtensionContext } from 'vscode';
import { SvgBadge } from './SvgBadge.js';

export function activate(context: ExtensionContext): void {
  context.subscriptions.push(window.registerFileDecorationProvider(new SvgBadge()));
}

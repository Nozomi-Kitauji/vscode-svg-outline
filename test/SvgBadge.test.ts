import { beforeEach, expect, it, vi } from 'vitest';
import type { ExtensionContext, FileDecorationProvider, Uri } from 'vscode';
import { activate } from '../src/extension.js';

const { stat, register } = vi.hoisted(() => ({
  stat: vi.fn(),
  register: vi.fn((_provider: FileDecorationProvider) => ({ dispose: vi.fn() })),
}));
vi.mock('vscode', () => ({
  workspace: { fs: { stat } },
  window: { registerFileDecorationProvider: register },
  languages: { registerDocumentSymbolProvider: vi.fn(() => ({ dispose: vi.fn() })) },
  FileType: { File: 1, Directory: 2 },
}));

let provider: FileDecorationProvider;
beforeEach(() => {
  vi.clearAllMocks();
  const subscriptions: ExtensionContext['subscriptions'] = [];
  activate({ subscriptions } as ExtensionContext);
  expect(register).toHaveBeenCalledTimes(1);
  expect(subscriptions).toContain(register.mock.results[0]!.value);
  provider = vi.mocked(register).mock.calls[0]![0] as FileDecorationProvider;
});

const badge = (path: string) => provider.provideFileDecoration({ path } as Uri, {
  isCancellationRequested: false, onCancellationRequested: vi.fn(),
});

it('只读文件信息，为 SVG 文件返回方括号，不传播到父目录', async () => {
  stat.mockResolvedValue({ type: 1 });
  expect(await badge('/example.svg')).toMatchObject({ badge: '[]', propagate: false });
  expect(await badge('/UPPER.SVG')).toMatchObject({ badge: '[]' });
});

it('非 SVG 不发起文件系统请求，目录和已删除的文件无标记', async () => {
  expect(await badge('/example.svg.txt')).toBeUndefined();
  expect(stat).not.toHaveBeenCalled();
  stat.mockResolvedValueOnce({ type: 2 }).mockRejectedValueOnce(new Error('文件已删除'));
  expect(await badge('/folder.svg')).toBeUndefined();
  expect(await badge('/gone.svg')).toBeUndefined();
});

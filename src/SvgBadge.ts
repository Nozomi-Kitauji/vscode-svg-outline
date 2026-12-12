import { FileType, workspace, type FileDecoration, type FileDecorationProvider, type Uri } from 'vscode';

export class SvgBadge implements FileDecorationProvider {
  async provideFileDecoration(uri: Uri): Promise<FileDecoration | undefined> {
    if (!/\.svg$/i.test(uri.path)) return;
    try {
      // 文件夹也可能叫 folder.svg。先筛后缀，再由文件系统判断类型。
      const { type } = await workspace.fs.stat(uri);
      if (type & FileType.File) return { badge: '[]', tooltip: 'SVG', propagate: false };
    } catch {
      // Explorer 请求与删除、重命名可能同时发生。
      return;
    }
  }
}

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temporary = mkdtempSync(join(tmpdir(), 'svg-outline-host-'));
try {
  const workspace = join(temporary, 'workspace');
  mkdirSync(workspace);
  copyFileSync(join(root, 'examples', 'example.svg'), join(workspace, 'example.svg'));
  const args = [
    '--new-window', '--wait', '--disable-extensions', '--skip-welcome', '--skip-release-notes',
    '--user-data-dir=' + join(temporary, 'user'),
    '--extensions-dir=' + join(temporary, 'extensions'),
    '--extensionDevelopmentPath=' + root,
    '--extensionTestsPath=' + join(root, 'test', 'host.cjs'),
    workspace,
  ];
  // Windows 下 code.cmd 通过命令解释器运行，其他平台直接调用 code。
  const windows = process.platform === 'win32';
  const run = spawnSync(windows ? process.env.ComSpec ?? 'cmd.exe' : 'code',
    windows ? ['/d', '/c', 'code.cmd', ...args] : args, {
      env: { ...process.env, SVG_OUTLINE_TEST_DIR: temporary },
      windowsHide: true, stdio: 'inherit', timeout: 120_000,
    });
  if (run.error) throw run.error;
  // 仅进程返回成功不能证明测试确实被宿主执行。
  const result = join(temporary, 'result.txt');
  const proof = existsSync(result) ? readFileSync(result, 'utf8') : '未收到测试宿主结果';
  if (run.status !== 0 || proof !== 'PASS') throw new Error(`VS Code 退出码 ${run.status}\n${proof}`);
  console.log('PASS VS Code 原生大纲层级、源码定位、未保存编辑与 XML 恢复');
} finally {
  rmSync(temporary, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

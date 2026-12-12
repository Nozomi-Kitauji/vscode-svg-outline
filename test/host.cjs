const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const vscode = require('vscode');

exports.run = async function run() {
  const temporary = process.env.SVG_OUTLINE_TEST_DIR;
  assert.ok(temporary, '请通过 test/run-host.mjs 创建隔离工作区');
  const result = join(temporary, 'result.txt');
  try {
    const extension = vscode.extensions.getExtension('Nozomi-Kitauji.svg-outline');
    assert.ok(extension, '开发宿主未找到本扩展');
    await extension.activate();

    const file = join(temporary, 'workspace', 'example.svg');
    const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
    const original = document.getText();
    const disk = readFileSync(file);
    const symbols = async () =>
      await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', document.uri) ?? [];
    const replace = async text => {
      const edit = new vscode.WorkspaceEdit();
      const entire = new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length));
      edit.replace(document.uri, entire, text);
      assert.equal(await vscode.workspace.applyEdit(edit), true);
    };

    // 从原生符号命令读取层级和选区，避免直接调用扩展内部的解析器。
    const root = (await symbols()).find(node => node.name === 'svg');
    assert.ok(root, '原生大纲应包含 svg 根节点');
    const [flow] = root.children;
    assert.equal(flow.name, 'g#flow');
    assert.deepEqual(flow.children.map(node => node.name), ['rect#start', 'text', 'g#next']);
    assert.deepEqual(flow.children[2].children.map(node => node.name), ['path', 'circle#end']);
    const rect = flow.children[0];
    assert.equal(rect.selectionRange.start.line, 2, 'rect#start 应定位到第 3 行');
    assert.equal(document.getText(rect.selectionRange), 'rect');
    assert.ok(rect.range.contains(rect.selectionRange));

    try {
      await replace(original.replace('<rect id="start"', '\n    <rect id="edited"'));
      assert.equal(document.isDirty, true);
      const edited = (await symbols())[0].children[0].children[0];
      assert.equal(edited.name, 'rect#edited');
      assert.equal(edited.selectionRange.start.line, 3);
      await replace('<svg><g id="');
      assert.deepEqual(await symbols(), [], '不完整 XML 应清空旧大纲');
      await replace('<svg><g><circle id="back"/></g></svg>');
      assert.equal((await symbols())[0].children[0].children[0].name, 'circle#back');
      assert.deepEqual(readFileSync(file), disk, '未保存的变更不应落盘');
    } finally {
      // 仅还原临时副本，避免关闭测试宿主时出现保存提示。
      await replace(original);
      if (document.isDirty) await document.save();
    }
    writeFileSync(result, 'PASS', 'utf8');
  } catch (error) {
    writeFileSync(result, String(error.stack ?? error), 'utf8');
    throw error;
  }
};

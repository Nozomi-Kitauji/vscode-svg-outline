# SVG Outline & Badges

在 Explorer 里识别 SVG 文件，在原生 Outline 中沿元素树跳转到源码。标记和大纲都属于编辑器界面，扩展不会改名、写入 SVG 或生成新 id。

## 运行与安装

使用 VS Code 桌面版 1.105 或更高版本。开发与打包建议使用 Node.js 24 和 npm 10 或更高版本。

1. 在仓库根目录执行 `npm ci` 和 `npm run build`。用 VS Code 打开仓库根目录，按 F5，选择「调试 SVG Outline & Badges」。新开发宿主会打开 [examples](examples)。
2. 在 Explorer 里找到 [example.svg](examples/example.svg)。如果只看到图片，点右上角 **Image Preview → Text Editor**，或右键标签选择 **Reopen Editor With… → Text Editor**。本次观察的 VS Code 1.150 默认用图片预览，未加载扩展时图片视图无法提供大纲，切换为 XML 文本后显示 `No symbols found`。
3. 展开 Explorer 下方的 **Outline**，展开 `svg → g#flow`，点击 `rect#start`。把 id 改成 `begin`，无需保存，大纲就会更新。暂时删去闭合标签后大纲清空，补回后恢复。
4. 如需常规安装，先在仓库根运行以下命令生成 VSIX，再从 VS Code 的扩展视图「… → Install from VSIX…」选择生成的文件。也可以直接使用第二条命令安装。无需发布到市场。

```sh
npx --yes @vscode/vsce@3.9.2 package --allow-missing-repository --skip-license --no-rewrite-relative-links
code --install-extension svg-outline-0.1.0.vsix
```

## A.1 文件标记

在独立开发宿主中，`example.svg` 右侧显示 `[]`。同后缀目录 `folder.svg` 以及两份 `notes.txt` 均无标记。若看不到任何装饰，可检查 Explorer 的 **Decorations: Badges** 设置。

![Explorer 中的 SVG 文件、同后缀目录与文本文件](docs/images/vscode-svg-badge.jpg)

## A.2 大纲与定位

实拍中选中第一个矩形，右下角状态栏显示 **Ln 3, Col 6**，对应第 3 行标签名的首字符。匿名元素显示 `text` 和 `path`。嵌套组 `g#next` 保留两个子节点及源码顺序。

![原生 Outline 选中 rect#start，源码定位到第 3 行](docs/images/vscode-svg-outline.jpg)

## A.3 谁负责显示，谁负责解释文档

[扩展清单](package.json) 声明入口和 onStartupFinished。VS Code 创建宿主、激活扩展并管理视图、文件系统和编辑缓冲区。[activate](src/extension.ts) 创建两个提供者，把注册返回的 Disposable 交给 context.subscriptions。卸载扩展时由宿主统一释放。

| 触发时机 | VS Code 的调用 | 扩展返回的内容 |
| --- | --- | --- |
| Explorer 需要显示某个 URI | window.registerFileDecorationProvider 注册的 [SvgBadge](src/SvgBadge.ts) 收到 provideFileDecoration 请求 | 先筛选后缀，再用 workspace.fs.stat 确认 File 类型。返回 badge 和 tooltip，关闭向父目录传播。非 SVG、目录或已删除资源返回 undefined |
| 打开或编辑匹配路径的文本 | languages.registerDocumentSymbolProvider 注册的 [SvgSymbolProvider](src/SvgSymbolProvider.ts) 收到 provideDocumentSymbols 请求 | 读取 document.getText()，将 [SvgOutline](src/SvgOutline.ts) 的解析结果转为有 children 的 DocumentSymbol。range 覆盖完整元素，selectionRange 只覆盖开标签的名字 |
| 用户点大纲节点 | 宿主读取 selectionRange 并导航 | 扩展无需监听鼠标或自行实现树视图。document.positionAt 将 UTF-16 偏移转为行列，中文、emoji 与 CRLF 均有测试 |

### Decorator 与 Adapter 的对应关系

经典 Decorator 让包装对象和被包装对象实现同一 Component 接口，把操作转发给内部对象，再增加行为。这里可以把 Explorer 渲染的行看作附加信息的展示对象。文件本身没有变化，宿主能组合多个提供者的结果，效果接近装饰。对象关系上，SvgBadge 实现的是 FileDecorationProvider，它没有持有并转发 Explorer 行对象，也无法代替文件对象。多个标记如何取舍由 VS Code 控制，插件没有构造一条包装链。

从 Adapter 角度看，VS Code 是调用者，FileDecorationProvider 是期望的目标接口。SvgBadge 组合使用 workspace.fs 的 stat，将 URI 和文件类型转成 UI 能消费的 FileDecoration。它还承担“哪些文件加标记”的规则。大纲一侧的适配边界更清晰，SvgOutline 只理解 XML 和字符偏移，SvgSymbolProvider 将这个结果转换为 VS Code 要求的 DocumentSymbol、Range 和 children。解析器测试无需启动编辑器。

### Phase 1 的哪些部分值得复用

以团队仓库的 [final](https://github.com/Galahad1123/SE-lab/tree/1f7f940923ff811b6befe087e64e2022a00dfa15) 为基准。考虑一个极小输入 `<svg><g><path id="arc"/><text>Hi</text></g></svg>`。大纲应该保留匿名 g、text 和 path#arc。

| Phase 1 模块 | 可借用的设计 | 在扩展中的取舍 |
| --- | --- | --- |
| [SvgCodec.decode](https://github.com/Galahad1123/SE-lab/blob/1f7f940923ff811b6befe087e64e2022a00dfa15/src/infrastructure/SvgCodec.ts) | 开标签入栈、闭标签出栈、栈顶确定父元素 | CLI 扫描显式 id、补齐匿名 id、校验几何。大纲保留作者写下的名称，用 saxes 一次解析并记录起止偏移 |
| [ShapeFactory](https://github.com/Galahad1123/SE-lab/blob/1f7f940923ff811b6befe087e64e2022a00dfa15/src/domain/ShapeFactory.ts) 与图形模型 | 容器和叶子构成有序的树 | CLI 按可编辑图形集合建模，会拒绝 path，图形也没有源码选区。大纲只需要名称、子节点和区间，不依赖移动、缩放或唯一 id |
| [TreeFormatter](https://github.com/Galahad1123/SE-lab/blob/1f7f940923ff811b6befe087e64e2022a00dfa15/src/cli/TreeFormatter.ts) | 沿有序 children 保留父子关系 | CLI 拼接缩进和属性字符串，不能从回显还原源码位置。扩展把 children 直接交给原生 Outline，折叠、排序和跳转由 VS Code 完成 |

这里没有复制 Phase 1 代码。扩展处理的是当前文本快照，支持超出 CLI 图形集合的 XML 元素。它不校验完整 SVG 规范，不提供新的图片预览，也不读取外部实体。

## 测试及 AI 协作复核

| 命令 | 验证证据 |
| --- | --- |
| `npm run check` | 严格类型检查及 12 项 Vitest 测试。[文件测试](test/SvgBadge.test.ts) 核对注册、目录、大小写与删除竞态。[解析测试](test/SvgOutline.test.ts) 核对嵌套、匿名元素、多行属性、注释、CDATA、转义、命名空间与畸形 XML |
| `npm run test:host` | 使用 PATH 中的 code，启动临时配置和临时样本。[宿主测试](test/host.cjs) 实际执行 vscode.executeDocumentSymbolProvider，验证第 3 行的 rect 改名并移到第 4 行，再输入不完整 XML，确认返回空列表。补齐后得到 circle#back，期间磁盘内容不变 |

实测两条命令均通过。复核 AI 方案时发现，仅按后缀会误标目录，复用 CLI 补 id 会让大纲显示源码里没有的名字。另外，Windows 的 code.cmd 曾在宿主断言失败时返回零，所以[启动脚本](test/run-host.mjs)还要求真实测试写出成功标记。各次实现与修正见 [变更记录](CHANGELOG.md)。

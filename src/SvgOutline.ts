import { SaxesParser } from 'saxes';

/** 所有区间都是源码中左闭右开的 UTF-16 偏移，可直接交给 document.positionAt。 */
export interface OutlineNode {
  name: string;
  start: number;
  end: number;
  selectionStart: number;
  selectionEnd: number;
  children: OutlineNode[];
}

/** 每次从当前编辑文本独立构建大纲，保留源码里的标签名和可选 id。 */
export class SvgOutline {
  parse(source: string): OutlineNode[] {
    const parser = new SaxesParser({ xmlns: true });
    const roots: OutlineNode[] = [];
    const stack: OutlineNode[] = [];

    parser.on('opentag', (tag) => {
      const parent = stack.at(-1);
      if (!parent && (tag.local !== 'svg' || (tag.uri && tag.uri !== 'http://www.w3.org/2000/svg'))) {
        throw new Error('根元素必须为 SVG');
      }
      // saxes 的 position 已越过右尖括号。合法 XML 属性值中不能直接出现左尖括号。
      const start = source.lastIndexOf('<', parser.position - 1);
      const id = tag.attributes.id?.value;
      const node: OutlineNode = {
        name: id ? `${tag.name}#${id}` : tag.name,
        start,
        end: parser.position,
        selectionStart: start + 1,
        selectionEnd: start + 1 + tag.name.length,
        children: [],
      };
      (parent?.children ?? roots).push(node);
      stack.push(node);
    });
    parser.on('closetag', () => {
      // 自闭合元素也会收到关闭事件，普通容器则在这里补齐整个子树的范围。
      const node = stack.pop();
      if (node) node.end = parser.position;
    });

    try {
      parser.write(source).close();
      return roots;
    } catch {
      // 编辑中的 XML 可能尚未闭合，下一次请求会重新解析最新文本。
      return [];
    }
  }
}

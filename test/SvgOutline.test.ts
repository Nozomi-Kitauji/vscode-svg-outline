import { describe, expect, it } from 'vitest';
import { SvgOutline } from '../src/SvgOutline.js';

describe('SVG 源码大纲', () => {
  it('按文档顺序保留根、嵌套组、未知图形和无 id 的元素', () => {
    const source = '<svg id="图"><g id="flow"><g><path id="p"/></g><text>开始</text></g></svg>';
    const roots = new SvgOutline().parse(source);
    expect(roots).toMatchObject([{
      name: 'svg#图',
      children: [{
        name: 'g#flow',
        children: [
          { name: 'g', children: [{ name: 'path#p', children: [] }] },
          { name: 'text', children: [] },
        ],
      }],
    }]);
  });

  it('跨 CRLF 和 emoji 按 UTF-16 定位，跳过注释和 CDATA 里的伪标签', () => {
    const rect = '<rect\r\n id="起点&amp;终点" data-info="a > b"/>';
    const group = '<g><!-- <ghost/> -->😀<![CDATA[<rect/>]]>' + rect + '</g>';
    const svg = '<svg>\r\n  ' + group + '\r\n</svg>';
    const source = '\uFEFF<?xml version="1.0"?>\r\n' + svg + '\n';
    const roots = new SvgOutline().parse(source);
    expect(roots).toHaveLength(1);
    const root = roots[0]!;
    const container = root.children[0]!;
    expect(container.children).toHaveLength(1);
    const leaf = container.children[0]!;
    expect(leaf.name).toBe('rect#起点&终点');
    for (const [node, element, tag] of [[root, svg, 'svg'], [container, group, 'g'], [leaf, rect, 'rect']] as const) {
      expect(source.slice(node.start, node.end)).toBe(element);
      expect(node.selectionStart).toBe(node.start + 1);
      expect(source.slice(node.selectionStart, node.selectionEnd)).toBe(tag);
    }
  });

  it('同一个解析器反映未保存的改名和位置变化，输入中断后能继续工作', () => {
    const outline = new SvgOutline();
    const original = outline.parse('<svg><circle id="old"/></svg>');
    expect(original[0]!.children[0]!.name).toBe('circle#old');
    expect(outline.parse('<svg><circle id="')).toEqual([]);
    const edited = outline.parse('<svg>\n  <circle id="new"/></svg>');
    expect(edited[0]!.children[0]).toMatchObject({ name: 'circle#new', start: 8 });
    expect(original[0]!.children[0]!.name).toBe('circle#old');
  });

  it('接受带前缀的 SVG，定位保留源码中的完整名称', () => {
    const source = '<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:g id="a"/></s:svg>';
    const [root] = new SvgOutline().parse(source);
    expect(root!.name).toBe('s:svg');
    const group = root!.children[0]!;
    expect(group.name).toBe('s:g#a');
    expect(source.slice(group.selectionStart, group.selectionEnd)).toBe('s:g');
  });

  it.each(['', '<svg><g>', '<svg><g></svg>', '<svg/><svg/>', '<html><svg/></html>', '<svg xmlns="urn:other"/>'])(
    '不为不完整 XML、错误嵌套或非 SVG 根返回部分大纲 %j', (source) => {
      expect(new SvgOutline().parse(source)).toEqual([]);
    },
  );
});

// Rehype plugin: a "Table: …" paragraph directly after a table becomes that table's <caption>.
// Runs after sanitising. It returns new nodes and leaves the input tree's children untouched.
import { CAPTION_PREFIX } from './tableMarkdown';

const isBlank = (node) => node.type === 'text' && !node.value.trim();

function captionFrom(node) {
  if (node?.tagName !== 'p') return null;
  const [first, ...rest] = node.children;
  if (first?.type !== 'text' || !first.value.startsWith(CAPTION_PREFIX)) return null;
  const lead = { ...first, value: first.value.slice(CAPTION_PREFIX.length).trimStart() };
  return { type: 'element', tagName: 'caption', properties: {}, children: [lead, ...rest] };
}

function attachCaptions(node) {
  if (!node.children) return node;
  const source = node.children.map(attachCaptions);
  const used = new Set();
  const children = source.reduce((result, child, index) => {
    if (used.has(index)) return result;
    if (child.tagName !== 'table') return [...result, child];
    let next = index + 1;
    while (source[next] && isBlank(source[next])) next += 1;
    const caption = captionFrom(source[next]);
    if (!caption) return [...result, child];
    used.add(next);
    return [...result, { ...child, children: [caption, ...child.children] }];
  }, []);
  return { ...node, children };
}

export function rehypeTableCaption() {
  return (tree) => attachCaptions(tree);
}

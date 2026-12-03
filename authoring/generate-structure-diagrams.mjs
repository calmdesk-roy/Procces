import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const problemsDirectory = path.join(directory, 'problems');
const examplesDirectory = path.join(directory, '..', 'images', 'examples');

const problemIds = [
    'lowest-common-ancestor-bst', 'balanced-binary-tree', 'reverse-linked-list', 'maximum-depth-tree',
    'lca-binary-tree', 'binary-tree-right-side-view', 'implement-trie', 'linked-list-cycle', 'add-two-numbers',
    'merge-two-sorted-lists', 'copy-list-random-pointer', 'reverse-nodes-k-group', 'invert-binary-tree',
    'symmetric-tree', 'construct-tree-preorder-inorder', 'flatten-binary-tree', 'binary-tree-maximum-path-sum',
    'binary-tree-level-order', 'kth-smallest-bst', 'validate-bst', 'sort-list', 'remove-nth-node-end',
    'linked-list-palindrome', 'mirror-tree', 'reorder-list', 'serialize-and-deserialize-binary-tree',
    'subtree-of-another-tree', 'design-add-and-search-words-data-structure', 'word-search-ii', 'same-tree',
    'delete-the-middle-node-of-a-linked-list', 'odd-even-linked-list', 'maximum-twin-sum-of-a-linked-list',
    'leaf-similar-trees', 'count-good-nodes-in-binary-tree', 'path-sum-iii', 'longest-zigzag-path-in-a-binary-tree',
    'maximum-level-sum-of-a-binary-tree', 'search-in-a-binary-search-tree', 'delete-node-in-a-bst',
    'reverse-linked-list-ii', 'remove-duplicates-from-sorted-list-ii', 'rotate-list', 'partition-list',
    'construct-binary-tree-from-inorder-and-postorder-traversal', 'populating-next-right-pointers-in-each-node-ii',
    'path-sum', 'sum-root-to-leaf-numbers', 'binary-search-tree-iterator', 'count-complete-tree-nodes',
    'average-of-levels-in-binary-tree', 'binary-tree-zigzag-level-order-traversal',
    'minimum-absolute-difference-in-bst', 'convert-sorted-array-to-binary-search-tree'
];

const linkedListIds = new Set([
    'reverse-linked-list', 'linked-list-cycle', 'add-two-numbers', 'merge-two-sorted-lists',
    'reverse-nodes-k-group', 'sort-list', 'remove-nth-node-end', 'linked-list-palindrome', 'reorder-list',
    'delete-the-middle-node-of-a-linked-list', 'odd-even-linked-list', 'maximum-twin-sum-of-a-linked-list',
    'reverse-linked-list-ii', 'remove-duplicates-from-sorted-list-ii', 'rotate-list', 'partition-list'
]);
const trieIds = new Set(['implement-trie', 'design-add-and-search-words-data-structure']);
const constructionIds = new Set([
    'construct-tree-preorder-inorder', 'construct-binary-tree-from-inorder-and-postorder-traversal',
    'convert-sorted-array-to-binary-search-tree'
]);
const treeTransformIds = new Set(['invert-binary-tree', 'mirror-tree']);

const escapeXml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const cleanText = (value) => value
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const formatValue = (value) => value.replace(/,\s*/g, ', ').replace(/\s+\]/g, ']');

const wrap = (value, length = 38) => {
    const words = formatValue(value).split(/\s+/);
    const lines = [];
    let line = '';
    for (const word of words) {
        if (`${line} ${word}`.trim().length > length && line) {
            lines.push(line);
            line = word;
        } else {
            line = `${line} ${word}`.trim();
        }
    }
    if (line) lines.push(line);
    return lines.slice(0, 3);
};

const textLines = (x, y, lines, className = 'detail', anchor = 'start') => lines
    .map((line, i) => `<text x="${x}" y="${y + i * 17}" text-anchor="${anchor}" class="${className}">${escapeXml(line)}</text>`)
    .join('');

const svgFrame = (title, body) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 560" role="img" aria-labelledby="title description">
  <title id="title">${escapeXml(title)} examples</title>
  <desc id="description">Two panels showing the supplied problem examples as input and expected output.</desc>
  <defs>
    <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#2563eb"/></marker>
    <style>
      text { font-family: Inter, Arial, sans-serif; fill: #18263d; }
      .title { font-size: 22px; font-weight: 760; }
      .panel-title { font-size: 17px; font-weight: 760; fill: #1d4ed8; }
      .label { font-size: 14px; font-weight: 720; }
      .detail { font-size: 13px; fill: #334155; }
      .small { font-size: 12px; fill: #475569; }
      .node { fill: #e8f1ff; stroke: #2563eb; stroke-width: 1.8; }
      .input-alt { fill: #f5e9ff; stroke: #7e22ce; stroke-width: 1.8; }
      .result { fill: #e8f8ef; stroke: #16835b; stroke-width: 1.8; }
      .empty { fill: #f4f6f9; stroke: #94a3b8; stroke-width: 1.5; }
      .panel { fill: #fbfdff; stroke: #cbd5e1; stroke-width: 1.5; }
      .edge { stroke: #2563eb; stroke-width: 2.2; fill: none; marker-end: url(#arrow); }
      .dash { stroke: #d97706; stroke-width: 1.8; fill: none; stroke-dasharray: 5 4; marker-end: url(#arrow); }
      .tree-edge { stroke: #64748b; stroke-width: 1.8; fill: none; }
    </style>
  </defs>
  <rect width="760" height="560" rx="16" fill="#f7fbff"/>
  <text x="28" y="36" class="title">${escapeXml(title)}</text>
  ${body}
</svg>`;

// Every renderer below is positioned relative to the first panel.  The group
// keeps both example panels identical without duplicating their coordinates.
const panel = (number, y, body) => `<rect x="18" y="${y}" width="724" height="226" rx="13" class="panel"/><text x="38" y="${y + 30}" class="panel-title">Example ${number}</text><g transform="translate(0 ${y - 18})">${body}</g>`;
const box = (x, y, label, style = 'node') => `<rect x="${x}" y="${y}" width="40" height="29" rx="7" class="${style}"/><text x="${x + 20}" y="${y + 20}" text-anchor="middle" class="label">${escapeXml(label)}</text>`;
const arrow = (x1, y1, x2, y2) => `<path d="M${x1},${y1} L${x2},${y2}" class="edge"/>`;

const listValues = (value) => {
    const arrays = value.match(/\[[^\[\]]*\]/g) || [];
    return arrays.map((array) => array.slice(1, -1).split(',').map((item) => item.trim()).filter(Boolean));
};

const drawList = (values, x, y, style = 'node') => {
    if (!values?.length) return `<text x="${x}" y="${y + 20}" class="detail">[]</text>`;
    const shown = values.slice(0, 6);
    const gap = Math.max(48, Math.min(66, 220 / Math.max(shown.length, 1)));
    let output = shown.map((value, i) => box(x + i * gap, y, value, style)).join('');
    output += shown.slice(0, -1).map((_, i) => arrow(x + 40 + i * gap, y + 14, x + (i + 1) * gap - 4, y + 14)).join('');
    if (values.length > shown.length) output += `<text x="${x + shown.length * gap}" y="${y + 20}" class="detail">…</text>`;
    return output;
};

const drawTree = (values, x, y, width = 260, outputStyle = 'node') => {
    if (!values?.length || values[0] === 'null') return `<text x="${x + width / 2}" y="${y + 54}" text-anchor="middle" class="detail">empty tree</text>`;
    const shown = values.slice(0, 7);
    const positions = shown.map((value, i) => {
        const level = Math.floor(Math.log2(i + 1));
        const first = 2 ** level - 1;
        const place = i - first;
        return { value, i, x: x + width * ((place + 0.5) / 2 ** level), y: y + level * 48 };
    });
    let output = '';
    for (const node of positions) {
        if (node.i > 0 && node.value !== 'null') {
            const parent = positions[Math.floor((node.i - 1) / 2)];
            if (parent?.value !== 'null') output += `<path d="M${parent.x},${parent.y + 15} L${node.x},${node.y - 15}" class="tree-edge"/>`;
        }
    }
    for (const node of positions) {
        if (node.value === 'null') continue;
        output += `<circle cx="${node.x}" cy="${node.y}" r="15" class="${outputStyle}"/><text x="${node.x}" y="${node.y + 5}" text-anchor="middle" class="label">${escapeXml(node.value)}</text>`;
    }
    return output;
};

const resultBadge = (value, x, y) => {
    const lines = wrap(value, 28);
    return `<rect x="${x}" y="${y}" width="260" height="${54 + lines.length * 17}" rx="10" class="result"/><text x="${x + 14}" y="${y + 23}" class="label">Expected output</text>${textLines(x + 14, y + 44, lines, 'detail')}`;
};

const parsedTree = (input) => {
    const array = input.match(/\[[^\[\]]*\]/)?.[0];
    const values = array?.slice(1, -1).trim();
    return values ? values.split(',').map((item) => item.trim()) : [];
};

const listPanel = (example) => {
    const inputs = listValues(example.input);
    const outputs = listValues(example.output);
    const hasTwoInputs = inputs.length > 1;
    const inputY = hasTwoInputs ? 92 : 117;
    let body = `<text x="42" y="72" class="label">Input</text><text x="430" y="72" class="label">Expected output</text>`;
    body += drawList(inputs[0], 42, inputY);
    if (hasTwoInputs) body += drawList(inputs[1], 42, inputY + 43, 'input-alt');
    body += arrow(318, 132, 404, 132);
    body += outputs.length ? drawList(outputs[0], 430, 117, 'result') : resultBadge(example.output, 430, 98);
    body += textLines(42, 183, wrap(`Input: ${example.input}`, 76), 'small');
    body += textLines(430, 183, wrap(`Output: ${example.output}`, 42), 'small');
    return body;
};

const randomListPanel = (example) => {
    const pairs = [...example.input.matchAll(/\[(-?\d+),(null|\d+)\]/g)].map((match) => [match[1], match[2]]);
    if (!pairs.length) return genericPanel(example);
    const drawRandom = (x, style, title) => {
        let content = `<text x="${x}" y="72" class="label">${title}</text>`;
        content += pairs.map(([value], i) => box(x + i * 50, 104, value, style)).join('');
        content += pairs.slice(0, -1).map((_, i) => arrow(x + 40 + i * 50, 118, x + 46 + i * 50, 118)).join('');
        content += pairs.map(([, target], i) => target === 'null' ? `<text x="${x + i * 50 + 20}" y="163" text-anchor="middle" class="small">r: ∅</text>` : `<path d="M${x + i * 50 + 20},133 C${x + i * 50 + 20},185 ${x + Number(target) * 50 + 20},185 ${x + Number(target) * 50 + 20},133" class="dash"/>`).join('');
        return content;
    };
    return `${drawRandom(38, 'node', 'Input list')}${arrow(332, 117, 404, 117)}${drawRandom(430, 'result', 'Deep copy')}${textLines(38, 205, wrap(`Input: ${example.input}`, 52), 'small')}${textLines(430, 205, wrap(`Output: ${example.output}`, 42), 'small')}`;
};

const cyclePanel = (example) => {
    const values = listValues(example.input)[0] || [];
    const position = Number(example.input.match(/pos\s*=\s*(-?\d+)/)?.[1] ?? -1);
    const hasCycle = position >= 0 && position < values.length;
    let body = `<text x="42" y="72" class="label">Input list${hasCycle ? ` (pos = ${position})` : ''}</text><text x="430" y="72" class="label">Expected output</text>`;
    body += drawList(values, 42, 116);
    if (hasCycle) {
        const gap = Math.max(48, Math.min(66, 220 / Math.max(Math.min(values.length, 6), 1)));
        const tailX = 42 + (Math.min(values.length, 6) - 1) * gap + 20;
        const targetX = 42 + position * gap + 20;
        body += `<path d="M${tailX},145 C${tailX},188 ${targetX},188 ${targetX},145" class="dash"/><text x="${targetX}" y="205" text-anchor="middle" class="small">tail connects to index ${position}</text>`;
    }
    body += arrow(318, 132, 404, 132);
    body += resultBadge(example.output, 430, 98);
    body += textLines(42, 221, wrap(`Input: ${example.input}`, 74), 'small');
    return body;
};

const treePanel = (example, showOutputTree = false) => {
    const inputValues = parsedTree(example.input);
    const outputValues = showOutputTree ? parsedTree(example.output) : [];
    let body = `<text x="42" y="72" class="label">Input tree</text><text x="430" y="72" class="label">Expected output</text>`;
    body += drawTree(inputValues, 45, 100, 250);
    body += arrow(320, 135, 404, 135);
    body += outputValues.length ? drawTree(outputValues, 435, 100, 250, 'result') : resultBadge(example.output, 410, 98);
    body += textLines(42, 190, wrap(`Input: ${example.input}`, 53), 'small');
    body += textLines(410, 190, wrap(`Output: ${example.output}`, 43), 'small');
    return body;
};

const treeToListPanel = (example) => {
    const inputValues = parsedTree(example.input);
    const output = example.output.match(/-?\d+/g) || [];
    let body = `<text x="42" y="72" class="label">Input tree</text><text x="430" y="72" class="label">Expected right chain</text>`;
    body += drawTree(inputValues, 45, 100, 250);
    body += arrow(320, 135, 404, 135);
    body += drawList(output, 430, 116, 'result');
    body += textLines(42, 190, wrap(`Input: ${example.input}`, 53), 'small');
    body += textLines(430, 190, wrap(`Output: ${example.output}`, 43), 'small');
    return body;
};

const operationsPanel = (example) => `<text x="42" y="72" class="label">Operations / input</text><text x="430" y="72" class="label">Expected output</text><rect x="40" y="92" width="310" height="92" rx="10" class="node"/>${textLines(56, 122, wrap(example.input, 43), 'detail')}<path d="M365,137 L404,137" class="edge"/>${resultBadge(example.output, 430, 98)}${textLines(42, 208, wrap(`Input: ${example.input}`, 52), 'small')}`;

const genericPanel = (example) => `<text x="42" y="72" class="label">Input</text><text x="430" y="72" class="label">Expected output</text><rect x="40" y="92" width="310" height="92" rx="10" class="node"/>${textLines(56, 122, wrap(example.input, 43), 'detail')}<path d="M365,137 L404,137" class="edge"/>${resultBadge(example.output, 430, 98)}${textLines(42, 208, wrap(`Input: ${example.input}`, 52), 'small')}`;

const resolvePanel = (id, example) => {
    if (id === 'copy-list-random-pointer') return randomListPanel(example);
    if (id === 'linked-list-cycle') return cyclePanel(example);
    if (id === 'flatten-binary-tree') return treeToListPanel(example);
    if (trieIds.has(id)) return operationsPanel(example);
    if (id === 'word-search-ii') return genericPanel(example);
    if (linkedListIds.has(id)) return listPanel(example);
    if (constructionIds.has(id) || treeTransformIds.has(id)) return treePanel(example, true);
    return treePanel(example);
};

const extractExamples = (article) => [...article.matchAll(/<div class="example">([\s\S]*?)<\/div>/g)]
    .slice(0, 2)
    .map((match) => {
        const text = cleanText(match[1]);
        const parts = text.match(/(?:Input|Operations):\s*(.*?)\s*Output(?:\s+after\s+[^:]+)?\s*:\s*(.*)$/i);
        if (!parts) return { input: text, output: 'See stated result.' };
        return { input: parts[1].trim(), output: parts[2].trim() };
    });

const titleFromArticle = (article) => cleanText(article.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] || 'Problem');
const files = await fs.readdir(problemsDirectory);
const articles = new Map(await Promise.all(files.filter((file) => file.endsWith('.html')).map(async (file) => {
    const article = await fs.readFile(path.join(problemsDirectory, file), 'utf8');
    return [article.match(/<article[^>]*\bid="([^"]+)"/)?.[1], article];
})));

await fs.mkdir(examplesDirectory, { recursive: true });
for (const id of problemIds) {
    const article = articles.get(id);
    if (!article) throw new Error(`Missing source card for ${id}.`);
    const examples = extractExamples(article);
    if (examples.length !== 2) throw new Error(`${id} must contain exactly two examples.`);
    const content = svgFrame(titleFromArticle(article), panel(1, 58, resolvePanel(id, examples[0])) + panel(2, 302, resolvePanel(id, examples[1])));
    await fs.writeFile(path.join(examplesDirectory, `${id}.svg`), `${content}\n`);
}
console.log(`Wrote ${problemIds.length} example-based structural SVG diagrams.`);

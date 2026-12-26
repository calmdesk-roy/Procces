import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const guidePath = path.join(directory, '..', 'study-guide.html');
const templatePath = path.join(directory, 'study-guide-template.html');
const problemsDirectory = path.join(directory, 'problems');
const studySetsPath = path.join(directory, 'study-sets.json');
const problemOverridesPath = path.join(directory, 'problem-overrides.json');
const cardsPlaceholder = '<!-- PROBLEM_CARDS -->';
const indexPlaceholder = '<!-- PROBLEM_INDEX -->';
const studySetButtonsPlaceholder = '<!-- STUDY_SET_BUTTONS -->';

const decodeHtml = (value) => value
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const escapeHtml = (value) => value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const decodeCodeHtml = (value) => value
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

const javaKeywords = new Set([
    'abstract', 'assert', 'break', 'case', 'catch', 'class', 'continue', 'default', 'do',
    'else', 'enum', 'extends', 'final', 'finally', 'for', 'if', 'implements', 'import',
    'instanceof', 'interface', 'new', 'package', 'private', 'protected', 'public', 'return',
    'static', 'switch', 'synchronized', 'this', 'throw', 'throws', 'try', 'void', 'while',
    'true', 'false', 'null'
]);

const javaTypes = new Set([
    'boolean', 'byte', 'char', 'double', 'float', 'int', 'long', 'short', 'String', 'Integer',
    'Long', 'Double', 'Boolean', 'Character', 'Object', 'Scanner', 'List', 'Map', 'Set',
    'Queue', 'Deque', 'ArrayList', 'ArrayDeque', 'HashMap', 'HashSet', 'PriorityQueue',
    'Collections', 'Arrays', 'Math', 'Random', 'StringBuilder', 'System'
]);

const nextNonWhitespace = (source, start) => {
    let i = start;
    while (i < source.length && /\s/.test(source[i])) i++;
    return source[i] || '';
};

const isBlockBrace = (line) => {
    const beforeBrace = line.trim();
    return /\)$/.test(beforeBrace)
        || /\b(?:class|interface|enum)\b/.test(beforeBrace)
        || /\b(?:else|try|finally|do)\s*$/.test(beforeBrace);
};

const formatJavaSource = (source) => {
    const output = [];
    const blockStack = [];
    let line = '';
    let indent = 0;
    let parentheses = 0;
    let quote = '';
    let escaped = false;
    let lineComment = false;
    let blockComment = false;

    const flush = () => {
        const content = line.trim();
        if (content) output.push(`${'    '.repeat(indent)}${content}`);
        line = '';
    };

    for (let i = 0; i < source.length; i++) {
        const ch = source[i];
        const next = source[i + 1] || '';

        if (lineComment) {
            line += ch;
            if (ch === '\n') { flush(); lineComment = false; }
            continue;
        }
        if (blockComment) {
            line += ch;
            if (ch === '*' && next === '/') { line += next; i++; blockComment = false; }
            if (ch === '\n') flush();
            continue;
        }
        if (quote) {
            line += ch;
            if (!escaped && ch === quote) quote = '';
            escaped = !escaped && ch === '\\';
            if (ch !== '\\') escaped = false;
            continue;
        }
        if (ch === '/' && next === '/') { line += ch + next; i++; lineComment = true; continue; }
        if (ch === '/' && next === '*') { line += ch + next; i++; blockComment = true; continue; }
        if (ch === '"' || ch === "'") { line += ch; quote = ch; escaped = false; continue; }
        if (ch === '(') { line += ch; parentheses++; continue; }
        if (ch === ')') { line += ch; parentheses = Math.max(0, parentheses - 1); continue; }
        if (ch === '{') {
            const isBlock = isBlockBrace(line);
            blockStack.push(isBlock);
            line += ch;
            if (isBlock) { flush(); indent++; }
            continue;
        }
        if (ch === '}') {
            const isBlock = blockStack.pop();
            if (isBlock) { flush(); indent = Math.max(0, indent - 1); line = '}'; flush(); }
            else line += ch;
            continue;
        }
        if (ch === ';') {
            line += ch;
            if (parentheses === 0) flush();
            continue;
        }
        if (ch === '\n') { flush(); continue; }
        line += ch;
    }
    flush();
    return output.join('\n');
};

const highlightJava = (source) => {
    let html = '';
    for (let i = 0; i < source.length;) {
        const ch = source[i];
        const next = source[i + 1] || '';

        if (ch === '/' && next === '/') {
            const end = source.indexOf('\n', i);
            const comment = source.slice(i, end === -1 ? source.length : end);
            html += `<span class="token-comment">${escapeHtml(comment)}</span>`;
            i += comment.length;
            continue;
        }
        if (ch === '/' && next === '*') {
            const end = source.indexOf('*/', i + 2);
            const comment = source.slice(i, end === -1 ? source.length : end + 2);
            html += `<span class="token-comment">${escapeHtml(comment)}</span>`;
            i += comment.length;
            continue;
        }
        if (ch === '"' || ch === "'") {
            const quote = ch;
            let end = i + 1;
            let escaped = false;
            while (end < source.length) {
                const current = source[end];
                if (!escaped && current === quote) { end++; break; }
                escaped = !escaped && current === '\\';
                if (current !== '\\') escaped = false;
                end++;
            }
            html += `<span class="token-string">${escapeHtml(source.slice(i, end))}</span>`;
            i = end;
            continue;
        }
        if (/[A-Za-z_$]/.test(ch)) {
            const match = source.slice(i).match(/^[A-Za-z_$][\w$]*/);
            const word = match[0];
            const following = nextNonWhitespace(source, i + word.length);
            let tokenClass = 'token-variable';
            if (javaKeywords.has(word)) tokenClass = 'token-keyword';
            else if (javaTypes.has(word) || /^[A-Z]/.test(word)) tokenClass = 'token-type';
            else if (following === '(') tokenClass = 'token-method';
            html += `<span class="${tokenClass}">${escapeHtml(word)}</span>`;
            i += word.length;
            continue;
        }
        if (/\d/.test(ch)) {
            const match = source.slice(i).match(/^\d+(?:\.\d+)?(?:[fFdDlL])?/);
            html += `<span class="token-number">${match[0]}</span>`;
            i += match[0].length;
            continue;
        }
        if ('+-*/%=!<>&|?:'.includes(ch)) {
            let operator = ch;
            if ('=<>!&|+-'.includes(ch) && '=<>|&+-'.includes(next)) { operator += next; i++; }
            html += `<span class="token-operator">${escapeHtml(operator)}</span>`;
            i++;
            continue;
        }
        html += escapeHtml(ch);
        i++;
    }
    return html;
};

const enhanceJavaCode = (article) => {
    return article.replace(/<pre><code class="language-java">([\s\S]*?)<\/code><\/pre>/g, (block, code) => {
        if (code.includes('token-keyword')) return block;
        const formatted = formatJavaSource(decodeCodeHtml(code));
        return `<pre><code class="language-java">${highlightJava(formatted)}</code></pre>`;
    });
};

const getSourceCards = (html) => {
    const cards = [];
    const articlePattern = /<article\b(?=[^>]*\bclass="problem")(?=[^>]*\bdata-source-order="(\d+)")[^>]*>[\s\S]*?<\/article>/g;

    for (const match of html.matchAll(articlePattern)) {
        const article = match[0];
        const order = Number.parseInt(match[1], 10);
        const id = article.match(/\bid="([^"]+)"/)?.[1];
        const heading = article.match(/<h3>([\s\S]*?)<\/h3>/)?.[1];
        if (!id || !heading) throw new Error(`Problem ${order} is missing an id or h3 heading.`);

        cards.push({
            article,
            id,
            order,
            title: decodeHtml(heading),
            start: match.index,
            end: match.index + article.length
        });
    }
    return cards;
};

const validateCards = (cards) => {
    if (cards.length < 152) throw new Error(`Expected at least 152 source-order cards, found ${cards.length}.`);

    const seenOrders = new Set();
    const seenIds = new Set();
    for (const card of cards) {
        if (seenOrders.has(card.order)) throw new Error(`Duplicate source order: ${card.order}.`);
        if (seenIds.has(card.id)) throw new Error(`Duplicate problem id: ${card.id}.`);
        seenOrders.add(card.order);
        seenIds.add(card.id);
    }

    const highestOrder = Math.max(...seenOrders);
    for (let order = 1; order <= highestOrder; order++) {
        if (!seenOrders.has(order)) throw new Error(`Missing source order: ${order}.`);
    }
};

const slugify = (value) => value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const defaultStudySets = {
    aliases: {},
    sets: {
        'blind-75': { label: 'Blind 75', questions: [] },
        'leetcode-75': { label: 'LeetCode 75', questions: [] },
        'top-interview-150': { label: 'Top Interview 150', questions: [] }
    }
};

const inferTopics = (title) => {
    const text = title.toLowerCase();
    const topics = new Set();
    const matches = (pattern) => pattern.test(text);

    if (matches(/linked list|sort list|list cycle|list node/)) topics.add('linked-lists');
    if (matches(/tree|bst|trie/)) topics.add('trees');
    if (matches(/island|course schedule|rotting|evaluate division/)) topics.add('graphs');
    if (matches(/matrix|flood fill|game of life|spiral|rotate image|2d array/)) topics.add('matrices');
    if (matches(/stack|queue|parentheses|decode string|daily temperatures|lru/)) topics.add('stack-queue');
    if (matches(/binary search|search|first bad version|find peak|find minimum|first and last/)) topics.add('binary-search');
    if (matches(/unique paths|subsequence|edit distance|house robber|climbing stairs|word break|coin change|increasing|palindromic|minimum path/)) topics.add('dynamic-programming');
    if (matches(/permutation|combination|generate parentheses|word search|letter combinations|recursion/)) topics.add('recursion-backtracking');
    if (matches(/string|character|palindrome|anagram|pangram|word|roman|ransom|isomorphic|substring|fizzbuzz|letter|decode/)) topics.add('strings');
    if (matches(/array|sum|number|element|sort|color|stock|water|interval|balloon|median|fibonacci|factorial|staircase|pattern|duplicate|rotate|perimeter|average|consecutive|jump|arrows|running|pivot|majority/)) topics.add('arrays');

    return [...(topics.size ? topics : ['other'])].sort();
};

const upsertDataAttribute = (article, name, value) => article.replace(/<article\b([^>]*)>/, (openingTag, attributes) => {
    const withoutExistingAttribute = attributes.replace(new RegExp(`\\s${name}="[^"]*"`, 'g'), '');
    return `<article${withoutExistingAttribute} ${name}="${escapeHtml(value)}">`;
});

const readStudySets = async () => {
    const parsed = JSON.parse(await fs.readFile(studySetsPath, 'utf8'));
    if (!parsed.sets || typeof parsed.sets !== 'object') {
        throw new Error('study-sets.json must contain a top-level "sets" object.');
    }
    return parsed;
};

const readProblemOverrides = async () => {
    try {
        const parsed = JSON.parse(await fs.readFile(problemOverridesPath, 'utf8'));
        if (typeof parsed !== 'object' || Array.isArray(parsed) || parsed === null) {
            throw new Error('problem-overrides.json must contain an object keyed by problem id.');
        }
        return parsed;
    } catch (error) {
        if (error.code === 'ENOENT') return {};
        throw error;
    }
};

const normaliseTitle = (value) => decodeHtml(value)
    .toLowerCase()
    .replace(/^\s*(?:\d+\s*\.?\s*)+/, '')
    .replace(/[^a-z0-9]+/g, '');

const getMemberships = (cards, sets, aliases = {}) => {
    const memberships = new Map(cards.map(({ id }) => [id, []]));
    const leetCodeQuestions = new Map();
    const cardsByTitle = new Map();
    for (const card of cards) {
        const titleKey = normaliseTitle(card.title);
        const matches = cardsByTitle.get(titleKey) || [];
        matches.push(card);
        cardsByTitle.set(titleKey, matches);
    }
    const unresolved = [];

    for (const [setKey, definition] of Object.entries(sets)) {
        const questions = definition.questions || [];
        if (!Array.isArray(questions)) {
            throw new Error(`Study set "${setKey}" must define a questions array.`);
        }

        for (const question of questions) {
            const directId = aliases[question.titleSlug] || question.titleSlug;
            const titleMatches = cardsByTitle.get(normaliseTitle(question.title)) || [];
            const card = cards.find(({ id }) => id === directId) || titleMatches[0];
            if (!card) {
                unresolved.push({ setKey, ...question });
                continue;
            }
            memberships.get(card.id).push(setKey);
            if (!leetCodeQuestions.has(card.id)) leetCodeQuestions.set(card.id, question);
        }
    }
    return { memberships, leetCodeQuestions, unresolved };
};

const addTitleMetadata = (article, question, studySets, sets) => {
    const labels = studySets.map((setKey) => sets[setKey].label);
    const count = labels.length;
    const frequency = count === 0 ? '' : ` <span class="study-frequency study-frequency--${count}" title="Appears in ${count} curated study ${count === 1 ? 'set' : 'sets'}: ${escapeHtml(labels.join(', '))}" aria-label="Appears in ${count} curated study ${count === 1 ? 'set' : 'sets'}">${count}</span>`;
    const difficulty = question?.difficulty
        ? ` <span class="leetcode-difficulty leetcode-difficulty--${escapeHtml(question.difficulty.toLowerCase())}" title="Official LeetCode difficulty">${escapeHtml(question.difficulty)}</span>`
        : ' <span class="leetcode-difficulty leetcode-difficulty--misc" title="No difficulty assigned">Misc</span>';

    return article.replace(/<h3([^>]*)>([\s\S]*?)<\/h3>/, (heading, attributes, title) => {
        const linkedTitle = question
            ? `<a class="problem-title-link" href="https://leetcode.com/problems/${escapeHtml(question.titleSlug)}/" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(decodeHtml(title))} on LeetCode">${title}</a>`
            : title;
        return `<h3${attributes} class="problem-title">${linkedTitle}${frequency}${difficulty}</h3>`;
    });
};

const renderIndex = (cards) => cards.map(({ id, title, order }) => {
    const indexTitle = title.replace(/^\s*\d+\s*\.?\s*/, '');
    return `                <li value="${order}" data-problem-id="${escapeHtml(id)}"><a href="#${escapeHtml(id)}">${escapeHtml(indexTitle)}</a></li>`;
}).join('\n');

const renderStudySetButtons = (sets, memberships) => Object.entries(sets).map(([setKey, definition]) => {
    const present = [...memberships.values()].filter((setKeys) => setKeys.includes(setKey)).length;
    const total = definition.questions.length;
    const label = present === total ? definition.label : `${definition.label} (${present}/${total})`;
    return `                        <button class="filter-tag-button study-set-tag" type="button" data-study-set="${escapeHtml(setKey)}" aria-pressed="false">${escapeHtml(label)}</button>`;
}).join('\n');

const applyProblemOverride = (article, override) => {
    if (!override?.description) return article;

    const summary = `<div class="problem-summary"><strong>Problem:</strong> ${escapeHtml(override.description)}</div>`;
    if (!/<div class="problem-summary">[\s\S]*?<\/div>/.test(article)) {
        throw new Error('A problem override was provided for a card without a problem summary.');
    }

    const sourceNote = override.sourceNote
        ? `\n                <p class="source-note"><strong>Study note:</strong> ${escapeHtml(override.sourceNote)}</p>`
        : '';
    return article.replace(/<div class="problem-summary">[\s\S]*?<\/div>/, `${summary}${sourceNote}`);
};

const structureVisuals = {
    'lowest-common-ancestor-bst': { asset: 'tree-lca.svg', alt: 'Binary search tree with nodes 2 and 8 meeting at the highlighted ancestor 6.', caption: 'The first node separating the two values is their lowest common ancestor.' },
    'balanced-binary-tree': { asset: 'tree-shape.svg', alt: 'Binary tree with subtree heights shown beside each branch.', caption: 'A tree is balanced when its left and right heights differ by at most one at every node.' },
    'reverse-linked-list': { asset: 'linked-list-flow.svg', alt: 'Linked-list arrows reversing from 1 to 2 to 3 into 3 to 2 to 1.', caption: 'Keep previous, current, and next references while reversing one link at a time.' },
    'maximum-depth-tree': { asset: 'tree-shape.svg', alt: 'Binary tree with its longest root-to-leaf depth highlighted.', caption: 'Depth is the length of the longest root-to-leaf branch.' },
    'lca-binary-tree': { asset: 'tree-lca.svg', alt: 'Binary tree with two target nodes connected through a highlighted lowest common ancestor.', caption: 'The first node whose subtrees contain both targets is the answer.' },
    'binary-tree-right-side-view': { asset: 'tree-levels.svg', alt: 'Binary tree levels with the rightmost node at each level highlighted.', caption: 'The right-side view takes the final visible node from every level.' },
    'implement-trie': { asset: 'trie-prefix.svg', alt: 'Trie branches sharing the prefixes c-a-t and c-a-r.', caption: 'Common prefixes share nodes, while word endings are marked separately.' },
    'linked-list-cycle': { asset: 'linked-list-cycle.svg', alt: 'Linked list tail pointing back to an earlier node while slow and fast pointers move around the cycle.', caption: 'A fast pointer eventually catches a slow pointer only when a cycle exists.' },
    'add-two-numbers': { asset: 'linked-list-add.svg', alt: 'Two reversed digit linked lists combining into a result chain with a carry.', caption: 'Add matching digit nodes and carry to the next result node.' },
    'merge-two-sorted-lists': { asset: 'linked-list-flow.svg', alt: 'Two ordered linked lists merging into one ascending chain.', caption: 'Attach the smaller current node, then advance only that list.' },
    'copy-list-random-pointer': { asset: 'linked-list-random.svg', alt: 'Linked-list next links with dashed random-pointer links to arbitrary nodes.', caption: 'A copy must preserve both sequential next links and arbitrary random links.' },
    'reverse-nodes-k-group': { asset: 'linked-list-groups.svg', alt: 'A linked list split into three-node groups with each full group reversed.', caption: 'Reverse one complete group at a time and leave a shorter trailing group unchanged.' },
    'invert-binary-tree': { asset: 'tree-mirror.svg', alt: 'Binary tree transformed into its mirror image by swapping every left and right child.', caption: 'Inversion swaps the two children at every node.' },
    'symmetric-tree': { asset: 'tree-mirror.svg', alt: 'Mirrored left and right binary subtrees matched across a vertical centre line.', caption: 'Symmetry compares opposite children: left with right and right with left.' },
    'construct-tree-preorder-inorder': { asset: 'tree-build.svg', alt: 'Preorder and inorder traversal sequences reconstructing a binary tree.', caption: 'Preorder selects the root; inorder divides values into left and right subtrees.' },
    'flatten-binary-tree': { asset: 'tree-flatten.svg', alt: 'Binary tree transformed into a single right-child preorder chain.', caption: 'The final list follows preorder and every left pointer becomes null.' },
    'binary-tree-maximum-path-sum': { asset: 'tree-path.svg', alt: 'Highlighted path travelling from one leaf through a tree node to another branch.', caption: 'At each node, combine the best non-negative contribution from each side.' },
    'binary-tree-level-order': { asset: 'tree-levels.svg', alt: 'Binary tree nodes grouped into horizontal breadth-first levels.', caption: 'A queue processes one complete level before starting the next.' },
    'kth-smallest-bst': { asset: 'tree-bst.svg', alt: 'Binary search tree with inorder visit order increasing from left to right.', caption: 'Inorder traversal of a BST visits values in sorted order.' },
    'validate-bst': { asset: 'tree-bst.svg', alt: 'Binary search tree showing valid lower and upper bounds for a subtree.', caption: 'Each node must stay within the bounds inherited from all its ancestors.' },
    'sort-list': { asset: 'linked-list-flow.svg', alt: 'Linked-list nodes split and merged into ascending order.', caption: 'Merge sort repeatedly combines two already sorted list segments.' },
    'remove-nth-node-end': { asset: 'linked-list-pointers.svg', alt: 'Fast and slow linked-list pointers separated by a fixed gap.', caption: 'When fast reaches the end, slow is immediately before the node to remove.' },
    'linked-list-palindrome': { asset: 'linked-list-pointers.svg', alt: 'Linked list split at the middle with its second half reversed for comparison.', caption: 'Compare the first half with the reversed second half.' },
    'mirror-tree': { asset: 'tree-mirror.svg', alt: 'Original binary tree and its mirrored version with left and right children swapped.', caption: 'Mirroring recursively exchanges each node’s children.' },
    'reorder-list': { asset: 'linked-list-reorder.svg', alt: 'Linked-list reorder sequence L0, Ln, L1, Ln-1.', caption: 'Split at the middle, reverse the second half, then weave both halves.' },
    'serialize-and-deserialize-binary-tree': { asset: 'tree-serialization-flow.svg', alt: 'Preorder tree values and null markers flowing into the same reconstructed binary tree.', caption: 'Preorder values plus null markers preserve enough shape information to rebuild the tree.' },
    'subtree-of-another-tree': { asset: 'tree-subtree.svg', alt: 'A smaller binary tree highlighted inside a larger binary tree.', caption: 'A subtree must match both values and structure from one candidate root.' },
    'design-add-and-search-words-data-structure': { asset: 'trie-wildcard.svg', alt: 'Trie wildcard search branching from a dot to possible next letters.', caption: 'A dot in a search can follow every child, while ordinary letters follow one edge.' },
    'word-search-ii': { asset: 'trie-board.svg', alt: 'Letter board beside a trie whose shared prefix prunes invalid search paths.', caption: 'Board DFS stops as soon as the current letters are not a trie prefix.' },
    'same-tree': { asset: 'tree-subtree.svg', alt: 'Two matching binary trees compared node by node.', caption: 'Both value and matching left-right structure must agree at every position.' },
    'delete-the-middle-node-of-a-linked-list': { asset: 'linked-list-pointers.svg', alt: 'Slow and fast pointers locating the middle node of a linked list.', caption: 'The slow pointer reaches the middle when the fast pointer reaches the end.' },
    'odd-even-linked-list': { asset: 'linked-list-reorder.svg', alt: 'Odd-position and even-position linked-list chains separated and reconnected.', caption: 'Maintain two chains, then append the even chain after the odd chain.' },
    'maximum-twin-sum-of-a-linked-list': { asset: 'linked-list-pointers.svg', alt: 'Linked-list halves paired from opposite ends after reversing the second half.', caption: 'Reverse the second half so each twin pair can be compared in one scan.' },
    'leaf-similar-trees': { asset: 'tree-leaves.svg', alt: 'Two binary trees with identical left-to-right leaf sequences highlighted.', caption: 'Only the ordered leaf values must match; the internal shapes may differ.' },
    'count-good-nodes-in-binary-tree': { asset: 'tree-path.svg', alt: 'Root-to-node paths labelled with the greatest value seen so far.', caption: 'A node is good when it is at least the maximum value on its root path.' },
    'path-sum-iii': { asset: 'tree-path.svg', alt: 'Several downward tree paths with a target sum highlighted.', caption: 'Prefix sums count earlier path totals that make the current path reach the target.' },
    'longest-zigzag-path-in-a-binary-tree': { asset: 'tree-zigzag.svg', alt: 'Binary tree path alternating left and right edges.', caption: 'A ZigZag path switches direction at every step.' },
    'maximum-level-sum-of-a-binary-tree': { asset: 'tree-levels.svg', alt: 'Binary tree levels with one row highlighted as the largest sum.', caption: 'Compute one sum per breadth-first level and keep the best level number.' },
    'search-in-a-binary-search-tree': { asset: 'tree-bst.svg', alt: 'Binary search tree path choosing left or right based on a target value.', caption: 'BST ordering discards one whole subtree at each comparison.' },
    'delete-node-in-a-bst': { asset: 'tree-bst.svg', alt: 'Binary search tree node replaced by its inorder successor.', caption: 'For two children, replace the node with the smallest value in its right subtree.' },
    'reverse-linked-list-ii': { asset: 'linked-list-groups.svg', alt: 'A middle linked-list segment reversed while the surrounding nodes stay connected.', caption: 'Reverse only the requested interval, then reconnect its two boundaries.' },
    'remove-duplicates-from-sorted-list-ii': { asset: 'linked-list-segments.svg', alt: 'Sorted linked-list duplicate run bypassed between two unique nodes.', caption: 'Skip every value that occurs more than once, including a duplicate run at the head.' },
    'rotate-list': { asset: 'linked-list-reorder.svg', alt: 'Linked-list tail connected to the head and cut after the new tail for rotation.', caption: 'Make a temporary cycle, then cut it at the new tail.' },
    'partition-list': { asset: 'linked-list-segments.svg', alt: 'Linked-list nodes split into less-than and greater-or-equal chains before joining.', caption: 'Preserve relative order by building two stable chains and connecting them.' },
    'construct-binary-tree-from-inorder-and-postorder-traversal': { asset: 'tree-build.svg', alt: 'Postorder and inorder traversal sequences reconstructing a binary tree.', caption: 'Postorder selects the root; inorder divides the values into its two subtrees.' },
    'populating-next-right-pointers-in-each-node-ii': { asset: 'tree-levels.svg', alt: 'Binary tree nodes connected horizontally across each level with next pointers.', caption: 'Each level forms a left-to-right next-pointer chain.' },
    'path-sum': { asset: 'tree-path.svg', alt: 'Root-to-leaf path labelled with values contributing to a target sum.', caption: 'Subtract each visited value; success occurs at a leaf when the remaining target is zero.' },
    'sum-root-to-leaf-numbers': { asset: 'tree-path.svg', alt: 'Root-to-leaf digits forming numbers along highlighted paths.', caption: 'Extend the current number with current × 10 + node value on each descent.' },
    'binary-search-tree-iterator': { asset: 'tree-iterator.svg', alt: 'Stack containing the left spine of a binary search tree for in-order iteration.', caption: 'The stack holds the next smallest path; after visiting a node, push its right subtree’s left spine.' },
    'count-complete-tree-nodes': { asset: 'tree-complete.svg', alt: 'Complete binary tree with a full left height and a partially filled final level.', caption: 'Equal leftmost and rightmost heights identify a perfect subtree that can be counted directly.' },
    'average-of-levels-in-binary-tree': { asset: 'tree-levels.svg', alt: 'Binary tree level rows with values combined into an average per row.', caption: 'Sum each breadth-first level and divide by the number of nodes in that level.' },
    'binary-tree-zigzag-level-order-traversal': { asset: 'tree-zigzag.svg', alt: 'Binary tree levels read left-to-right then right-to-left in alternating order.', caption: 'Reverse the read direction after every level.' },
    'minimum-absolute-difference-in-bst': { asset: 'tree-bst.svg', alt: 'Inorder BST values shown in increasing order with adjacent differences compared.', caption: 'The smallest BST difference must occur between adjacent inorder values.' },
    'convert-sorted-array-to-binary-search-tree': { asset: 'tree-build.svg', alt: 'Sorted array middle values chosen recursively to form a balanced binary search tree.', caption: 'Choosing each middle element as root keeps the constructed BST height balanced.' }
};

const addStructureVisual = (article, problemId) => {
    const visual = structureVisuals[problemId];
    if (!visual) return article;
    const problemTitle = decodeHtml(article.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] || 'Problem');
    const figure = `\n                <figure class="source-visual generated-visual example-visual">\n                    <img src="images/examples/${escapeHtml(problemId)}.svg" alt="${escapeHtml(`${problemTitle}: supplied Example 1 and Example 2 shown as input and expected output.`)}" loading="lazy">\n                    <figcaption>Both supplied examples shown as input → expected output.</figcaption>\n                </figure>`;
    return article.replace(/(<div class="problem-summary"[^>]*>[\s\S]*?<\/div>)/, `$1${figure}`);
};

const normaliseApproachLabels = (article) => {
    if (!/<p><strong>Approach [23]:<\/strong>/.test(article)) return article;
    return article.replace(/<p><strong>Approach:<\/strong>/, '<p><strong>Approach 1:</strong>');
};

// Keep each complexity explanation attached to its green metric. This makes
// the time/space claim and the reason for it readable as one compact block.
const inlineComplexityReasons = (article) => article.replace(
    /<div class="complexity">([\s\S]*?)<\/div>\s*<div class="complexity-reason">([\s\S]*?)<\/div>/g,
    (_match, metrics, reasons) => {
        const time = metrics.match(/<strong>Time<\/strong>\s*([^<]+)/i)?.[1]?.trim() || '—';
        const space = metrics.match(/<strong>Space<\/strong>\s*([^<]+)/i)?.[1]?.trim() || '—';
        const explanation = (label) => {
            const match = reasons.match(new RegExp(`<p>\\s*<strong>${label}:<\\/strong>\\s*([\\s\\S]*?)<\\/p>`, 'i'));
            return match ? match[1].trim() : '';
        };
        return `<div class="complexity"><span class="complexity-item"><strong>Time ${time}:</strong> ${explanation('Time')}</span><span class="complexity-item"><strong>Space ${space}:</strong> ${explanation('Space')}</span></div>`;
    }
);

const build = async () => {
    const [template, studySetData, overrides, filenames] = await Promise.all([
        fs.readFile(templatePath, 'utf8'),
        readStudySets(),
        readProblemOverrides(),
        fs.readdir(problemsDirectory)
    ]);

    if (!template.includes(cardsPlaceholder) || !template.includes(indexPlaceholder)
        || !template.includes(studySetButtonsPlaceholder)) {
        throw new Error('The template is missing a required generated-content placeholder.');
    }

    const fragmentFiles = filenames.filter((name) => name.endsWith('.html')).sort();
    const rawCards = await Promise.all(fragmentFiles.map(async (filename) => {
        const article = await fs.readFile(path.join(problemsDirectory, filename), 'utf8');
        const [card] = getSourceCards(article);
        if (!card || getSourceCards(article).length !== 1) {
            throw new Error(`${filename} must contain exactly one source-order problem article.`);
        }
        return card;
    }));

    validateCards(rawCards);
    const cards = rawCards.sort((first, second) => first.order - second.order);
    const knownIds = new Set(cards.map(({ id }) => id));
    for (const problemId of Object.keys(overrides)) {
        if (!knownIds.has(problemId)) throw new Error(`Unknown problem override id: ${problemId}.`);
    }
    const { memberships, leetCodeQuestions, unresolved } = getMemberships(
        cards,
        studySetData.sets,
        studySetData.aliases || {}
    );
    const renderedCards = cards.map((card) => {
        const existingTopics = card.article.match(/\bdata-topics="([^"]*)"/)?.[1]
            .split(' ').filter(Boolean);
        const topics = existingTopics?.length ? existingTopics : inferTopics(card.title);
        const studySets = memberships.get(card.id).sort();
        const articleWithOverride = applyProblemOverride(card.article, overrides[card.id]);
        const articleWithStructureVisual = addStructureVisual(articleWithOverride, card.id);
        const articleWithApproachLabels = normaliseApproachLabels(articleWithStructureVisual);
        const articleWithComplexity = inlineComplexityReasons(articleWithApproachLabels);
        const articleWithJavaEnhancements = enhanceJavaCode(articleWithComplexity);
        const articleWithTitleMetadata = addTitleMetadata(
            articleWithJavaEnhancements,
            leetCodeQuestions.get(card.id),
            studySets,
            studySetData.sets
        );
        const articleWithStudySets = upsertDataAttribute(
            upsertDataAttribute(articleWithTitleMetadata, 'data-topics', topics.join(' ')),
            'data-study-sets',
            studySets.join(' ')
        );
        const articleWithFrequency = upsertDataAttribute(
            articleWithStudySets,
            'data-study-frequency',
            String(studySets.length)
        );
        return upsertDataAttribute(
            articleWithFrequency,
            'data-difficulty',
            leetCodeQuestions.get(card.id)?.difficulty?.toLowerCase() || 'misc'
        );
    });

    const output = template
        .replace(indexPlaceholder, renderIndex(cards))
        .replace(studySetButtonsPlaceholder, renderStudySetButtons(studySetData.sets, memberships))
        .replace(cardsPlaceholder, renderedCards.join('\n\n'));
    await fs.writeFile(guidePath, output);
    console.log(`Built study-guide.html with ${cards.length} ordered problem cards and ${unresolved.length} unmapped study-set questions.`);
};

const initialize = async () => {
    const [guide, existingProblemFiles] = await Promise.all([
        fs.readFile(guidePath, 'utf8'),
        fs.readdir(problemsDirectory, { withFileTypes: true }).catch((error) => {
            if (error.code === 'ENOENT') return [];
            throw error;
        })
    ]);

    if (existingProblemFiles.some((entry) => entry.isFile() && entry.name.endsWith('.html'))) {
        throw new Error('problems/ already contains fragments; refusing to overwrite them.');
    }

    const cards = getSourceCards(guide);
    validateCards(cards);
    const problemsSectionStart = guide.indexOf('<section id="problems">');
    const problemsHeadingEnd = guide.indexOf('</h2>', problemsSectionStart);
    const finalCardEnd = Math.max(...cards.map(({ end }) => end));
    const problemsSectionEnd = guide.indexOf('</section>', finalCardEnd);
    if (problemsSectionStart < 0 || problemsHeadingEnd < 0 || problemsSectionEnd < 0) {
        throw new Error('Could not isolate the solved-problems section for migration.');
    }

    const sectionOpening = guide.slice(problemsSectionStart, problemsHeadingEnd + '</h2>'.length);
    let template = `${guide.slice(0, problemsSectionStart)}${sectionOpening}\n\n            ${cardsPlaceholder}\n${guide.slice(problemsSectionEnd)}`;
    const indexPattern = /<ol class="question-index">[\s\S]*?<\/ol>/;
    if (!indexPattern.test(template)) throw new Error('Could not locate the problem index for migration.');
    template = template.replace(indexPattern, `<ol class="question-index">\n                ${indexPlaceholder}\n            </ol>`);

    await fs.mkdir(problemsDirectory, { recursive: true });
    for (const card of cards) {
        const filename = `${String(card.order).padStart(3, '0')}-${slugify(card.id)}.html`;
        await fs.writeFile(path.join(problemsDirectory, filename), `${card.article}\n`);
    }
    await fs.writeFile(templatePath, template);
    try {
        await fs.access(studySetsPath);
    } catch {
        await fs.writeFile(studySetsPath, `${JSON.stringify(defaultStudySets, null, 2)}\n`);
    }
    await build();
};

const command = process.argv[2];
if (command === '--initialize') {
    await initialize();
} else if (!command) {
    await build();
} else {
    console.error('Usage: node authoring/build-study-guide.mjs [--initialize]');
    process.exitCode = 1;
}

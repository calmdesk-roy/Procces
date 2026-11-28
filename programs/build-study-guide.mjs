import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const guidePath = path.join(directory, 'study-guide.html');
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
    const validIds = new Set(cards.map(({ id }) => id));
    const memberships = new Map(cards.map(({ id }) => [id, []]));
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
        }
    }
    return { memberships, unresolved };
};

const renderIndex = (cards) => cards.map(({ id, title }) => {
    const indexTitle = title.replace(/^\s*\d+\s*\.?\s*/, '');
    return `                <li data-problem-id="${escapeHtml(id)}"><a href="#${escapeHtml(id)}">${escapeHtml(indexTitle)}</a></li>`;
}).join('\n');

const renderStudySetButtons = (sets, memberships) => Object.entries(sets).map(([setKey, definition]) => {
    const present = [...memberships.values()].filter((setKeys) => setKeys.includes(setKey)).length;
    const total = definition.questions.length;
    const label = present === total ? definition.label : `${definition.label} (${present}/${total})`;
    return `                    <button class="study-set-tag" type="button" data-study-set="${escapeHtml(setKey)}" aria-pressed="false">${escapeHtml(label)}</button>`;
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
    const { memberships, unresolved } = getMemberships(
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
        return upsertDataAttribute(
            upsertDataAttribute(articleWithOverride, 'data-topics', topics.join(' ')),
            'data-study-sets',
            studySets.join(' ')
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
    console.error('Usage: node programs/build-study-guide.mjs [--initialize]');
    process.exitCode = 1;
}

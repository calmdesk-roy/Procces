# Java DSA Study Guide

`study-guide.html` is the published guide. It is generated from the files in `authoring/`.

```bash
node authoring/build-study-guide.mjs
```

`reference/patterns-handbook.html` is a separate, self-contained Java DSA pattern reference. It does not need a build step or external image files.

## Where to edit

- `authoring/problems/` — one HTML fragment per numbered source problem. The filename begins with its three-digit source order.
- `authoring/study-guide-template.html` — page layout, styles, navigation, filtering, and scripts.
- `authoring/study-sets.json` — memberships for Blind 75, LeetCode 75, and Top Interview 150.
- `authoring/problem-overrides.json` — complete statements and source notes for entries where the original document supplied only a title or no runnable code.
- `images/` — published visual assets. Use paths such as `images/image66.png` inside a problem fragment; the generated guide is now at the repository root.
- `authoring/generate-structure-diagrams.mjs` — reads the two supplied examples from each linked-list, tree, and trie card and creates SVGs showing the actual input and expected output. Run it after changing those examples.
- `archive/programs_backup.html` — unchanged Google Docs archive retained as the original reference; it is not used by the build.

Do not edit `study-guide.html` directly. It is regenerated from the template and fragments.

## Add a problem

1. Copy `authoring/problem-template.html` into `authoring/problems/` and rename it using the next source order, for example `153-example-problem.html`.
2. Give its article a unique `id`, the matching `data-source-order`, complete description, examples, code, complexity, and reasoning.
3. Optionally set `data-topics` on the article with space-separated values such as `arrays binary-search`. If omitted, the build script infers useful topic filters from the title.
4. Run the build command above and open the generated `study-guide.html`.

## Study-set filters

The study-set buttons use the official LeetCode question metadata in `study-sets.json`. The build script matches each question by its LeetCode slug first and then by its normalized title. When a current guide card uses a different id or title, add its mapping to the top-level `aliases` object.

```json
"aliases": {
  "two-sum": "two-sum-source"
}
```

New LeetCode cards should use the official LeetCode slug as their fragment/article id. This makes later study-set matching automatic.

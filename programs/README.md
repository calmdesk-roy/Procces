# Study guide authoring

`study-guide.html` is generated for GitHub/HTMLPreview. Edit the source files below, then rebuild it.

```bash
node programs/build-study-guide.mjs
```

## Where to edit

- `problems/` — one HTML fragment per numbered source problem. The filename begins with its three-digit source order.
- `study-guide-template.html` — page layout, styles, navigation, filtering, and scripts.
- `study-sets.json` — memberships for Blind 75, LeetCode 75, and Top Interview 150.
- `problem-overrides.json` — complete statements and source notes for entries where the original document supplied only a title or no runnable code.
- `images/` — visual assets. Use paths such as `images/image66.png` inside a problem fragment; the generated guide stays in `programs/`, so existing image paths continue to work.

Do not edit `study-guide.html` directly. It is regenerated from the template and fragments.

## Add a problem

1. Copy `problem-template.html` into `problems/` and rename it using the next source order, for example `153-example-problem.html`.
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

import { marked as base } from "marked";
import markedFootnote from "marked-footnote";

// `marked` is a process-wide singleton, so every caller that renders post
// content imports it from here to get the same extensions (web, preview,
// email, RSS, summaries, reading time).
//
// GFM footnotes: `text[^id]` refs plus `[^id]: …` definitions render as
// superscript links and a `<section class="footnotes">` with back-references,
// matching GitHub's markup. marked-footnote declares a `marked >= 7` peer range
// but only relies on the `extensions`/`walkTokens` APIs that marked 4 has;
// `components/markdown.test.tsx` covers it against the installed version.
//
// The back-reference label is fixed (no `{0}`) so the raw footnote label never
// lands inside an attribute: email and RSS output are not DOMPurify-sanitized.
base.use(markedFootnote({ backRefLabel: "Back to content" }));

// Export a local binding, not `export { marked }`. With `"sideEffects": false`
// in package.json, the production bundle resolves a re-export straight to the
// `marked` package and drops this module, `use()` call included.
// `marked.test.ts` builds a bundle to cover it.
export const marked = base;

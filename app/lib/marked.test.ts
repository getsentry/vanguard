import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

// Vitest runs modules unbundled, so it can't see what the production build
// tree-shakes away. Bundle a caller of this module the way `pnpm build` does
// (same package.json `sideEffects`) and render with the bundled output.
const bundleMarkedCaller = async (dir: string) => {
  const entry = path.join(dir, "caller.ts");
  const markedModule = path.resolve(import.meta.dirname, "marked.ts");
  await writeFile(
    entry,
    `import { marked } from ${JSON.stringify(markedModule)};
     export const render = (content: string) => marked.parse(content);`,
  );
  await build({
    configFile: false,
    logLevel: "silent",
    ssr: { noExternal: true },
    build: {
      ssr: entry,
      outDir: path.join(dir, "out"),
      rollupOptions: { output: { entryFileNames: "caller.mjs" } },
    },
  });
  return import(pathToFileURL(path.join(dir, "out", "caller.mjs")).href);
};

test("the production bundle keeps the footnote extension", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "vanguard-marked-"));
  try {
    const { render } = await bundleMarkedCaller(dir);
    const html: string = render("Text[^note].\n\n[^note]: A note.");
    expect(html).toContain('href="#footnote-note"');
    expect(html).toContain('<section class="footnotes" data-footnotes>');
    expect(html).not.toContain("[^note]");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 60_000);

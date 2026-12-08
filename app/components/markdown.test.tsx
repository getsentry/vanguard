// @vitest-environment happy-dom
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { createMemoryRouter, RouterProvider } from "react-router";
import Markdown from "./markdown";

// Tells React this environment supports act().
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let roots: Root[] = [];

const mount = async (content: string) => {
  const router = createMemoryRouter(
    [{ path: "/p/:postId", element: <Markdown content={content} /> }],
    { initialEntries: ["/p/1"] },
  );
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () => root.render(<RouterProvider router={router} />));
  return { container, router };
};

const render = async (content: string) => (await mount(content)).container;

afterEach(async () => {
  for (const root of roots) await act(async () => root.unmount());
  roots = [];
  document.body.innerHTML = "";
});

describe("Markdown footnotes", () => {
  test("renders named footnote refs linked to their definitions", async () => {
    const dom = await render("Called it `sry`.[^sry]\n\n[^sry]: Read it out loud.");

    const ref = dom.querySelector("sup > a[data-footnote-ref]")!;
    expect(ref.textContent).toBe("1");
    expect(ref.getAttribute("id")).toBe("footnote-ref-sry");
    expect(ref.getAttribute("href")).toBe("#footnote-sry");

    const item = dom.querySelector("section.footnotes[data-footnotes] li#footnote-sry")!;
    expect(item.textContent).toContain("Read it out loud.");
    const backref = item.querySelector("a[data-footnote-backref]")!;
    expect(backref.getAttribute("href")).toBe("#footnote-ref-sry");
  });

  test("numbers footnotes by first use and links every repeated ref back", async () => {
    const dom = await render("One[^b] two[^a] three[^b].\n\n[^a]: Footnote A.\n[^b]: Footnote B.");

    const refs = [...dom.querySelectorAll("a[data-footnote-ref]")];
    expect(refs.map((a) => a.textContent)).toEqual(["1", "2", "1"]);
    expect(refs.map((a) => a.getAttribute("id"))).toEqual([
      "footnote-ref-b",
      "footnote-ref-a",
      "footnote-ref-b-2",
    ]);

    const items = [...dom.querySelectorAll(".footnotes li")];
    expect(items.map((li) => li.id)).toEqual(["footnote-b", "footnote-a"]);
    const backrefs = [...items[0].querySelectorAll("a[data-footnote-backref]")];
    expect(backrefs.map((a) => a.getAttribute("href"))).toEqual([
      "#footnote-ref-b",
      "#footnote-ref-b-2",
    ]);
  });

  test("keeps indented paragraphs inside a multi-paragraph footnote", async () => {
    const dom = await render(
      "Text[^long]\n\n[^long]: First paragraph.\n\n    Second paragraph.\n\nAfter the footnote.",
    );

    const paragraphs = [...dom.querySelectorAll("#footnote-long p")];
    expect(paragraphs.map((p) => p.textContent?.replace(" ↩", ""))).toEqual([
      "First paragraph.",
      "Second paragraph.",
    ]);
    expect(dom.querySelector(".footnotes")!.textContent).not.toContain("After the footnote.");
  });

  test("renders inline code and links inside footnotes", async () => {
    const dom = await render(
      "Parsed[^peggy]\n\n[^peggy]: Used [Peggy](https://peggyjs.org/) for `sentry issue list`.",
    );

    const item = dom.querySelector("#footnote-peggy")!;
    expect(item.querySelector("code")!.textContent).toBe("sentry issue list");
    expect(item.querySelector('a[href="https://peggyjs.org/"]')!.textContent).toBe("Peggy");
  });

  test("leaves unknown refs as text and doesn't leak footnotes between renders", async () => {
    await render("A[^x]\n\n[^x]: X.");
    const dom = await render("No definition[^missing].");

    expect(dom.querySelector("[data-footnote-ref]")).toBeNull();
    expect(dom.querySelector(".footnotes")).toBeNull();
    expect(dom.textContent).toContain("[^missing]");
  });

  test("navigates in-page links through the router", async () => {
    const { container, router } = await mount("A[^x]\n\n[^x]: X.");

    await act(async () =>
      container.querySelector<HTMLAnchorElement>("[data-footnote-ref]")!.click(),
    );
    expect(router.state.location).toMatchObject({ pathname: "/p/1", hash: "#footnote-x" });

    await act(async () =>
      container.querySelector<HTMLAnchorElement>("[data-footnote-backref]")!.click(),
    );
    expect(router.state.location.hash).toBe("#footnote-ref-x");
    expect(router.state.historyAction).toBe("PUSH");
  });
});

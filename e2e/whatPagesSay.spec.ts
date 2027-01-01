import { expect, test } from "./editor";
import { keptPattern, onCleanPatternsPage } from "./patternPages";

test("each page says what it is to search engines and link previews", async ({ page, request }) => {
	const html = await (await request.get("/patterns")).text();
	expect(html).toContain("<title>Pattern generator — Linjal</title>");
	expect(html).toContain('<link rel="canonical" href="https://linjal.app/patterns"/>');
	expect(html).toContain(
		'<meta property="og:image" content="https://linjal.app/og-patterns.jpg"/>',
	);
	expect(html.match(/<meta property="og:image"/g)).toHaveLength(1);

	for (const [path, image] of [
		["/patterns/generator", "/og-generator.jpg"],
		["/patterns/editor", "/og-pattern-editor.jpg"],
	]) {
		const made = await (await request.get(path)).text();
		expect(made).toContain(`<meta property="og:image" content="https://linjal.app${image}"/>`);
		expect(made).toContain('<link rel="canonical" href="https://linjal.app/patterns"/>');
		expect((await request.get(image)).ok(), image).toBe(true);
	}

	expect(html).toContain('<meta name="theme-color" content="#2ff0b4"/>');
	await page.goto("/patterns/editor");
	await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#050608");
	expect(html).toContain('<meta name="twitter:card" content="summary_large_image"/>');
	expect(html).toMatch(/<link rel="preload" href="[^"]+\.woff2" as="font"/);
	expect(html.match(/<meta name="description"/g)).toHaveLength(1);

	for (const path of [
		"/og.jpg",
		"/og-editor.jpg",
		"/og-patterns.jpg",
		"/robots.txt",
		"/sitemap.xml",
		"/site.webmanifest",
	]) {
		expect((await request.get(path)).ok(), path).toBe(true);
	}

	// A template's page is known by its own name and address; one that isn't there is the editor's.
	const template = await (await request.get("/template/neon-street")).text();
	expect(template).toContain("<title>Neon Street template — Linjal</title>");
	expect(template).toContain(
		'content="A rainy street at night with animated neon. A free template',
	);
	expect(template).toContain(
		'<link rel="canonical" href="https://linjal.app/template/neon-street"/>',
	);
	const missing = await (await request.get("/template/nothing-here")).text();
	expect(missing).toContain('<link rel="canonical" href="https://linjal.app"/>');

	// A share link's page may be read, or X draws no preview of it, but it isn't to be indexed.
	const robots = await (await request.get("/robots.txt")).text();

	for (const path of ["/p/", "/d/"]) {
		expect(robots).not.toContain(`Disallow: ${path}`);
		const shared = await (await request.get(`${path}nothing-here`)).text();
		expect(shared).toContain('<meta name="robots" content="noindex, nofollow"/>');
		expect(shared).toMatch(
			/<meta property="og:image" content="https:\/\/linjal\.app\/og[^"]*\.(png|jpg)"\/>/,
		);
	}

	await page.goto("/");
	await expect(page).toHaveTitle("Linjal: pattern generator, SVG and pixel art editor");
});

test("a page whose scripts don't run says what it is and where else to go", async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto("/patterns/editor");
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pattern editor — Linjal");
	await expect(page.getByText(/^An infinite art machine\. Generate vector art/)).toBeVisible();
	await page.getByRole("link", { name: "Start page" }).click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(
		"Linjal: pattern generator, SVG and pixel art editor",
	);
	await expect(
		page.getByText(
			/^A free pattern generator, gradient generator, SVG editor and pixel art editor/,
		),
	).toBeVisible();
	await context.close();
});

test("an address that leads nowhere says so, with the ways on", async ({ page, pageErrors }) => {
	expect((await page.goto("/nothing-here"))?.status()).toBe(404);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("There's no page here");
	// The browser itself logs that the page wasn't found.
	expect(pageErrors.splice(0)).toEqual([expect.stringContaining("404")]);
	await page.getByRole("link", { name: "Go to patterns" }).click();
	await expect(page).toHaveURL(/\/patterns$/);
});

test("/mönster, the patterns page in Swedish, goes on to /patterns with any pattern's link", async ({
	page,
}) => {
	await page.goto("/mönster");
	await expect(page).toHaveURL(/\/patterns$/);
	const shared = Buffer.from(
		JSON.stringify({ pattern: { kind: "stripes", seed: 5, colors: ["#101820", "#f2aa4c"] } }),
	).toString("base64url");
	await page.goto("about:blank");
	await page.goto(`/m%C3%B6nster#${shared}`);
	await onCleanPatternsPage(page, "/patterns/generator");
	await expect
		.poll(async () => (await keptPattern(page)).pattern)
		.toMatchObject({ kind: "stripes", seed: 5 });
});

test("the site tells a program how to link to a pattern, and its example opens that pattern", async ({
	page,
	request,
}) => {
	const index = await (await request.get("/llms.txt")).text();
	const link = index.match(/https?:\/\/\S+\/patterns#[\w-]+/)?.[0] ?? "";
	expect(link).not.toBe("");
	await page.goto(new URL(link).pathname + new URL(link).hash);
	await onCleanPatternsPage(page, "/patterns/generator");
	await expect(page.getByRole("button", { name: /Chevrons/ }).first()).toBeVisible();
	await expect(page.locator("[data-why-not]")).toHaveCount(0);
	await expect
		.poll(async () => (await keptPattern(page)).pattern)
		.toMatchObject({ kind: "chevrons", variant: "down", colorShares: [1.35, 0.45, 1.2] });
});

test("the site tells a program how to link to a gradient, and lists every ready-made one", async ({
	page,
	request,
}) => {
	const index = await (await request.get("/llms.txt")).text();
	const link = index.match(/https?:\/\/\S+\/gradients\/editor#ey[\w-]+/)?.[0] ?? "";
	expect(link).not.toBe("");
	expect(index).toContain("/gradients.txt");
	expect(await (await request.get("/gradients.txt")).text()).toMatch(/\ntaxi-home: .+ with rain\n/);
	await page.goto(new URL(link).pathname + new URL(link).hash);
	await expect.poll(() => new URL(page.url()).pathname).toBe("/gradients/editor");
	await expect(page.locator("canvas").first()).toBeVisible();
});

test("the site tells a program how to draw: an index, the guide, the format, a checker and the templates", async ({
	request,
}) => {
	const index = await (await request.get("/llms.txt")).text();
	expect(index).toContain("/guide.md");
	expect(index).toContain("/schema.json");
	const guide = await request.get("/guide.md");
	expect(guide.headers()["content-type"]).toContain("text/markdown");
	expect(await guide.text()).toContain("# Drawing a document");
	const schema = await (await request.get("/schema.json")).json();
	expect(Object.keys(schema.properties)).toContain("shapes");
	// Every template opens by the checker's own word, and something that isn't a document doesn't.
	const starters: { id: string; document: string }[] = await (
		await request.get("/api/starters")
	).json();
	expect(starters.length).toBeGreaterThan(5);
	const prism = await (await request.get(starters[0].document)).text();
	const checked = await (await request.post("/api/check", { data: prism })).json();
	expect(checked.opens).toBe(true);
	expect(checked.warnings).toEqual([]);
	const refused = await (
		await request.post("/api/check", { data: '{"shapes":[{"id":1}]}' })
	).json();
	expect(refused.opens).toBe(false);
	expect(refused.errors.length).toBeGreaterThan(0);
	expect((await request.post("/api/check", { data: "not json" })).status()).toBe(400);
});

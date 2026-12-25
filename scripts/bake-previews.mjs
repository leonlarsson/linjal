#!/usr/bin/env node
/**
 * Writes the pictures links are previewed with, 1200 × 630 (the pages' own twice that):
 *
 * - public/og.jpg for the app's start page, public/og-editor.jpg for the editor, templates and shared
 *   documents, and public/og-patterns.jpg, og-overprint.jpg, og-explore.jpg and og-slice.jpg for the
 *   patterns' pages: each its name and a line on the art in scripts/preview-art/ (`PAGE_CARDS`);
 * - with Overprint's, src/ui/overprint/offered.webp, the print it opens on, and with Slice's,
 *   src/ui/slice/pictures/, the picture it opens on for windows of a few shapes, which the server
 *   sends;
 * - public/og-patterns/<slug>.jpg for the page about each kind: its name beside the example the page
 *   opens with, or over one of the preview's own (`doc/patternPages.ts` has all three);
 * - public/og-examples/<id>.jpg for each example in examples/patterns/: the example itself, as it
 *   opens, with its name in a corner, and with it public/example-tiles/<id>.webp, the same picture
 *   small and without the name, which the patterns' start page shows on a phone or a tablet.
 *
 * Pages missing from public/sitemap.xml are added to it, and what's there of an example that's gone
 * is taken out.
 *
 *   node scripts/bake-previews.mjs                 those that are missing
 *   node scripts/bake-previews.mjs home            the app's start page's again
 *   node scripts/bake-previews.mjs editor          the editor's again
 *   node scripts/bake-previews.mjs patterns        the patterns' start page's again
 *   node scripts/bake-previews.mjs overprint       the overprint page's again
 *   node scripts/bake-previews.mjs explore         Explore's again
 *   node scripts/bake-previews.mjs slice           the slice page's again
 *   node scripts/bake-previews.mjs weave rings     these kinds' again
 *   node scripts/bake-previews.mjs examples/canyon this example's again, after a change to it
 *   node scripts/bake-previews.mjs --all           every one again
 *
 * Needs the dev server (`pnpm dev`, or E2E_BASE_URL). CHROMIUM is a path to a browser, where
 * Playwright has none of its own.
 */
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { chromium } from "@playwright/test";

const ROOT = new URL("../", import.meta.url).pathname;
const OUT = `${ROOT}public/og-patterns/`;
const ART = `${ROOT}scripts/preview-art/`;
const OVERPRINT_STILL_OUT = `${ROOT}src/ui/overprint/offered.webp`;
const SLICE_STILLS_OUT = `${ROOT}src/ui/slice/pictures/`;
/** The rooms the slice page's first picture is made for, and how wide its files are, in pixels. */
const SLICE_STILLS = [
	{ name: "widest", width: 2700, height: 1000, widths: [1500, 2600] },
	{ name: "broad", width: 2400, height: 1000, widths: [1500, 2600] },
	{ name: "wider", width: 2170, height: 1000, widths: [1500, 2600] },
	{ name: "wide", width: 1850, height: 1000, widths: [1500, 2600] },
	{ name: "square", width: 1350, height: 1000, widths: [1200] },
	{ name: "tall", width: 1000, height: 1250, widths: [960] },
	{ name: "tallest", width: 1000, height: 1610, widths: [900] },
];
const EXAMPLES_OUT = `${ROOT}public/og-examples/`;
const TILES_OUT = `${ROOT}public/example-tiles/`;
/** An example's small picture: what's of its preview above the name, as sharp as a phone shows it. */
const TILE = { width: 560, height: 315, left: 120, across: 960, quality: 0.6 };
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const SIZE = { width: 1200, height: 630 };
/** What examples are made at. */
const EXAMPLE = { width: 1920, height: 1080 };
const MOST_BYTES = 60_000;
/** How finely it's saved: as finely as fits, and a pattern too fine for any is seen closer up. */
const QUALITIES = [88, 82, 76, 70, 64, 58];
const ZOOMS = [1, 1.25, 1.5, 1.75, 2];
/** Hair-thin lines all over take more the closer they're seen: those are shown whole, less finely. */
const MOST_BYTES_OF_LINES = 85_000;
const QUALITIES_OF_LINES = [58, 54, 50, 46, 42, 38, 34, 30, 27, 24];
const TRIES = [
	...ZOOMS.flatMap((zoom) => QUALITIES.map((quality) => ({ zoom, quality, most: MOST_BYTES }))),
	...QUALITIES_OF_LINES.map((quality) => ({ zoom: 1, quality, most: MOST_BYTES_OF_LINES })),
];

/**
 * An example is shown whole, however fine it is, and there are many, so each is as small as still
 * looks well. The finest are saved the least finely, where it shows the least: hairlines all over
 * stay crisp even so, and softened to save more they'd be gone.
 */
const TRIES_OF_EXAMPLE = [
	...[78, 70, 62, 54].map((quality) => ({ quality, most: 42_000 })),
	...[48, 42, 36, 30].map((quality) => ({ quality, most: 60_000 })),
	...[26, 22, 18].map((quality) => ({ quality, most: 85_000 })),
];

/**
 * A page's own picture stands for all of it, so it's twice as large as the rest and as fine as a
 * chat app still takes (WhatsApp leaves out one over some 600 kB), to be looked into closely.
 */
const PAGE_SCALE = 2;
const TRIES_OF_PAGE = [94, 92, 90, 88, 86, 84, 82, 80, 77, 74, 70].map((quality) => ({
	quality,
	most: 580_000,
}));

/**
 * The pages with a picture of their own: the art (2400 × 1260, its left side left empty), what's
 * written on it and in what color. Those within the patterns say so beside the app's name, and the
 * app's own has its name large.
 */
const PAGE_CARDS = [
	{
		id: "home",
		file: "og",
		ink: "#ffe9c7",
		line: "Free vector art editor<br>and pattern generator",
	},
	{
		id: "editor",
		file: "og-editor",
		ink: "#ffffff",
		word: "Editor",
		line: "Draw and animate<br>vector art, free",
	},
	{
		id: "patterns",
		file: "og-patterns",
		ink: "#ffe9c7",
		word: "Pattern<br>generator",
		line: "An infinite art machine, free",
	},
	{
		id: "overprint",
		file: "og-overprint",
		ink: "#14204d",
		under: "Patterns",
		word: "Overprint",
		line: "Print one pattern<br>over another",
	},
	{
		id: "explore",
		file: "og-explore",
		ink: "#ffe9c7",
		under: "Patterns",
		word: "Explore",
		line: "Go into a pattern and<br>find more like it",
	},
	{
		id: "slice",
		file: "og-slice",
		ink: "#ffe9c7",
		under: "Patterns",
		word: "Slice",
		line: "Cut one pattern open<br>with another",
	},
];

const asked = process.argv.slice(2);
const font = readFileSync(
	`${ROOT}node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2`,
).toString("base64");
/** The mark without the dark tile it stands on as an icon, which would show over a picture. */
const mark = readFileSync(`${ROOT}public/favicon.svg`, "utf8").replace(/<rect[^>]*\/>/, "");

/**
 * How a card looks: the words on near black and the picture beside them, further to the right where
 * what to see in it (`focus`, from the left) would lie under them, and to the left, as far as it
 * still fills the card, where that lies at its right.
 */
const besideOf = (focus) => {
	const moved = Math.max(-0.2, 0.5 - focus) * 1000;
	const [dark, dim, clear] = moved > 0 ? [280 + moved, 340 + moved, 480 + moved] : [400, 500, 700];
	return `
	img { top: 0; left: ${280 + moved}px; height: 630px; transform: scale(var(--zoom, 1)); transform-origin: ${focus * 100}% 50%; }
	.shade { background: linear-gradient(90deg, #050608 ${dark}px, #050608e0 ${dim}px, #05060800 ${clear}px); }`;
};

/** Or, for a page with a preview of its own, that picture across all of it, darker under the words. */
const acrossOf = ({ left, top }) => `
	img { left: ${left}px; top: ${top}px; }
	.shade { background: linear-gradient(90deg, #050608f0 0, #050608d0 300px, #05060870 540px, #05060800 800px); }`;

const WORDS = `
	@font-face { font-family: Inter; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); }
	* { margin: 0; box-sizing: border-box; }
	body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #050608; color: #fff; font-family: Inter; }
	.words { position: absolute; left: 85px; top: 50%; transform: translateY(-50%); }
	.app { display: flex; align-items: center; gap: 20px; margin-left: -5px; font-size: 42px; font-weight: 600; letter-spacing: -0.02em; white-space: nowrap; }
	.app svg { width: 58px; height: 58px; }
	.app span { margin-left: -12px; color: #a9adb5; font-weight: 500; }
	h1 { width: max-content; margin: 26px 0 28px; font-size: 88px; line-height: 1.05; font-weight: 700; letter-spacing: -0.035em; }
	p { color: #e4e6ea; font-size: 34px; line-height: 1.3; }`;

const wordsOf = ({ app, word }) =>
	`<div class="words"><div class="app">${mark}${app}<span>Patterns</span></div><h1>${word}</h1><p>Free vector<br>pattern generator</p></div>`;

/** The mark in the color of the words beside it. */
const markInInk = mark.replace(/(stroke|fill)="#[0-9a-fA-F]{3,6}"/g, '$1="currentColor"');

/** A page's card: its words at the left of its art, the page's name as large as fits there. */
const pageCardOf = ({ app, id, ink, word, under, line }) => `<!doctype html>
<style>
	@font-face { font-family: Inter; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); }
	* { margin: 0; box-sizing: border-box; }
	body { position: relative; width: 1200px; height: 630px; overflow: hidden; color: ${ink}; font-family: Inter; letter-spacing: -0.02em; }
	img { position: absolute; width: 1200px; }
	.app { position: absolute; left: 56px; top: 48px; display: flex; align-items: center; gap: 12px; font-size: 34px; font-weight: 600; }
	.app svg { width: ${word ? 46 : 78}px; height: ${word ? 46 : 78}px; }
	.app span { margin-left: -3px; font-weight: 400; }
	.words { position: absolute; left: 56px; bottom: 50px; }
	h1 { margin-left: -5px; font-size: 108px; line-height: 0.96; font-weight: 600; letter-spacing: -0.055em; }
	p { margin-top: 18px; font-size: 30px; line-height: 1.3; }
</style>
<img src="data:image/webp;base64,${readFileSync(`${ART}${id}.webp`).toString("base64")}">
<div class="app">${markInInk}${word ? app : ""}${under ? `<span>${under}</span>` : ""}</div>
<div class="words"><h1>${word ?? app}</h1><p>${line}</p></div>`;

const cardOf = ({ app, word, picture, looks }) => `<!doctype html>
<style>
	${WORDS}
	img { position: absolute; }
	.shade { position: absolute; inset: 0; }
	${looks}
</style>
<img src="${picture}">
<div class="shade"></div>
${wordsOf({ app, word })}`;

/** A long name is set smaller, so it stays on the dark. */
const fitName = (card, most = 430) =>
	card.evaluate(async (widest) => {
		await document.fonts.ready;
		const title = document.querySelector("h1");
		title.style.fontSize = `${Math.min(88, (88 * widest) / title.offsetWidth)}px`;
	}, most);

/** Run in the app's page: one of the slice page's pictures made by hand, in a size of its own. */
const sliceIn = (app, { which = 0, width, height, across, type = "image/png", quality = 0.72 }) =>
	app.evaluate(
		async (of) => {
			const { composedSlice } = await import("/src/editor/slices.ts");
			const { docOfSlice } = await import("/src/doc/slice.ts");
			const { exportDoc } = await import("/src/render/exports.ts");
			const doc = docOfSlice(composedSlice(of.which, { width: of.width, height: of.height }));
			// Twice as large and then brought down, so fine lines are as smooth as the page has them.
			const scale = (2 * of.across) / of.width;
			const large = await createImageBitmap(
				await exportDoc(doc, { format: "png", scale, time: 0 }),
			);
			const canvas = document.createElement("canvas");
			canvas.width = of.across;
			canvas.height = Math.round((of.across * of.height) / of.width);
			const context = canvas.getContext("2d");
			context.imageSmoothingQuality = "high";
			context.drawImage(large, 0, 0, canvas.width, canvas.height);
			return canvas.toDataURL(of.type, of.quality);
		},
		{ which, width, height, across, type, quality },
	);

const saveSliceStills = async (app) => {
	mkdirSync(SLICE_STILLS_OUT, { recursive: true });
	for (const { name: shape, widths, ...size } of SLICE_STILLS) {
		for (const across of widths) {
			const still = await sliceIn(app, { ...size, across, type: "image/webp" });
			const file = across === widths[0] ? shape : `${shape}-large`;
			writeFileSync(`${SLICE_STILLS_OUT}${file}.webp`, Buffer.from(still.split(",")[1], "base64"));
		}
	}
};

/** Run in the app's page: an offered print as a data URL, so wide. */
const printIn = (app, id, width, type) =>
	app.evaluate(
		async (of) => {
			const { OFFERED_PRINTS } = await import("/src/editor/overprints.ts");
			const { docOfOverprint } = await import("/src/doc/overprint.ts");
			const { buildDisplayList } = await import("/src/doc/displayList.ts");
			const { renderToCanvas } = await import("/src/render/drawCanvas.ts");
			const { print } = OFFERED_PRINTS.find((one) => one.id === of.id) ?? OFFERED_PRINTS[0];
			const list = buildDisplayList(docOfOverprint(print), 0);
			return renderToCanvas(list, of.width / print.width).toDataURL(of.type, 0.86);
		},
		{ id, width, type },
	);

/** An example's card: the picture across all of it, and its name on a label in the corner. */
const exampleCardOf = ({ app, name, picture, top }) => `<!doctype html>
<style>
	@font-face { font-family: Inter; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); }
	* { margin: 0; box-sizing: border-box; }
	body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #050608; color: #fff; font-family: Inter; }
	img { position: absolute; left: 0; top: ${top}px; width: 1200px; }
	.label { position: absolute; left: 0; bottom: 0; display: flex; align-items: center; padding: 17px 28px 18px 22px; background: #050608; white-space: nowrap; }
	.label svg { width: 48px; height: 48px; margin-right: 12px; }
	h1 { font-size: 42px; line-height: 1; font-weight: 700; letter-spacing: -0.03em; }
	p { margin: 5px 0 0 16px; color: #a9adb5; font-size: 28px; line-height: 1; font-weight: 500; letter-spacing: -0.015em; }
</style>
<img src="${picture}">
<div class="label">${mark}<h1>${name}</h1><p>${app} Patterns</p></div>`;

/** The site map with every page about patterns in it, one after another: the kinds', then the examples'. */
const withPages = (map, url, slugs, ids) => {
	const lineOf = (path) => `\t<url><loc>${url}/patterns/${path}</loc></url>`;
	const lines = map.split("\n");
	const others = lines.filter((line) => !line.includes("/patterns/"));
	const kinds = lines.filter((line) => /\/patterns\/(?!examples\b)/.test(line));
	const added = slugs.map(lineOf).filter((line) => !kinds.includes(line));
	const examples = ["examples", ...ids.map((id) => `examples/${id}`)].map(lineOf);
	const at = others.findIndex((line) => line.includes("/patterns<")) + 1;
	return [...others.slice(0, at), ...kinds, ...added, ...examples, ...others.slice(at)].join("\n");
};

/** Run in the app's page: an example's picture as a data URL, so large and so far into its loop. */
const drawnIn = (app, id, { scale, height, at }) =>
	app.evaluate(
		async (of) => {
			const { pictureOfExample, PATTERN_EXAMPLES } = await import("/src/editor/patternExamples.ts");
			const { docOfPicture } = await import("/src/editor/patternLink.ts");
			const { exportDoc } = await import("/src/render/exports.ts");
			const example = PATTERN_EXAMPLES.find((one) => one.id === of.id);
			const doc = docOfPicture(pictureOfExample(example));
			const png = await exportDoc(doc, {
				format: "png",
				scale: of.scale ?? of.height / doc.height,
				time: of.at * example.seconds,
			});
			return new Promise((resolve) => {
				const reader = new FileReader();
				reader.onload = () => resolve(reader.result);
				reader.readAsDataURL(png);
			});
		},
		{ id, scale, height, at },
	);

/** An example's small picture, made of its preview. */
const saveTile = async (card, id) => {
	const preview = readFileSync(`${EXAMPLES_OUT}${id}.jpg`).toString("base64");
	const small = await card.evaluate(
		async ({ from, width, height, left, across, quality }) => {
			const image = Object.assign(new Image(), { src: from });
			await image.decode();
			const canvas = Object.assign(document.createElement("canvas"), { width, height });
			const context = canvas.getContext("2d");
			context.imageSmoothingQuality = "high";
			context.drawImage(image, left, 0, across, (across * height) / width, 0, 0, width, height);
			return canvas.toDataURL("image/webp", quality);
		},
		{ from: `data:image/jpeg;base64,${preview}`, ...TILE },
	);
	writeFileSync(`${TILES_OUT}${id}.webp`, Buffer.from(small.split(",")[1], "base64"));
};

/** The card as a file, at the first of these that's small enough, or the last. */
const savedAt = async (card, tries, file) => {
	let bytes;
	for (const { zoom = 1, quality, most } of tries) {
		await card.evaluate((to) => document.body.style.setProperty("--zoom", to), zoom);
		bytes = await card.screenshot({ type: "jpeg", quality });
		if (bytes.length <= most) {
			break;
		}
	}
	writeFileSync(file, bytes);
	console.log(`${file.slice(`${ROOT}public/`.length)}, ${Math.round(bytes.length / 1000)} kB`);
	return bytes.length;
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
	const app = await browser.newPage();
	await app.goto(`${baseURL}/patterns`);
	const { name, url, pages, examples } = await app.evaluate(async () => {
		const { APP_NAME, APP_URL } = await import("/src/lib/app.ts");
		const { PATTERN_KIND_PAGES } = await import("/src/doc/patternPages.ts");
		const { patternKindOf } = await import("/src/doc/patterns.ts");
		const { openingOfKind, ownPreviewOfKind } = await import("/src/editor/kindShowcase.ts");
		const { PATTERN_EXAMPLES } = await import("/src/editor/patternExamples.ts");
		const { shownFromOf } = await import("/src/editor/exampleLinks.ts");
		return {
			name: APP_NAME,
			url: APP_URL,
			pages: Object.entries(PATTERN_KIND_PAGES).map(([kind, { slug }]) => {
				const own = ownPreviewOfKind(kind);
				const { example, opensAt = 0, focus = [0.5, 0.5] } = own ?? openingOfKind(kind);
				return {
					slug,
					word: patternKindOf(kind).name,
					id: example.id,
					focus,
					at: own ? (own.at ?? 0) : opensAt,
					scale: own?.scale,
				};
			}),
			examples: PATTERN_EXAMPLES.map((example) => {
				const { opensAt = 0, focus = [0.5, 0.5] } = shownFromOf(example);
				return { id: example.id, name: example.name, at: opensAt, focus };
			}).sort((one, other) => (one.id < other.id ? -1 : 1)),
		};
	});
	const addressed = [
		...PAGE_CARDS.map(({ id }) => id),
		...pages.map(({ slug }) => slug),
		...examples.map(({ id }) => `examples/${id}`),
	];
	const unknown = asked.filter((one) => one !== "--all" && !addressed.includes(one));
	if (unknown.length > 0) {
		throw new Error(`Neither one of the pages', a kind's nor an example: ${unknown.join(", ")}`);
	}
	const isWanted = (address, file) =>
		asked.length === 0 ? !existsSync(file) : asked.includes("--all") || asked.includes(address);
	const mapFile = `${ROOT}public/sitemap.xml`;
	writeFileSync(
		mapFile,
		withPages(
			readFileSync(mapFile, "utf8"),
			url,
			pages.map(({ slug }) => slug),
			examples.map(({ id }) => id),
		),
	);
	mkdirSync(OUT, { recursive: true });
	for (const folder of [EXAMPLES_OUT, TILES_OUT]) {
		mkdirSync(folder, { recursive: true });
		for (const file of readdirSync(folder)) {
			if (!examples.some(({ id }) => id === file.replace(/\.\w+$/, ""))) {
				unlinkSync(`${folder}${file}`);
			}
		}
	}
	const card = await browser.newPage({ viewport: SIZE });
	const sizes = [];
	const pageCard = await browser.newPage({ viewport: SIZE, deviceScaleFactor: PAGE_SCALE });
	for (const page of PAGE_CARDS) {
		const file = `${ROOT}public/${page.file}.jpg`;
		if (!isWanted(page.id, file)) {
			continue;
		}
		if (page.id === "overprint") {
			const still = await printIn(app, "", 900, "image/webp");
			writeFileSync(OVERPRINT_STILL_OUT, Buffer.from(still.split(",")[1], "base64"));
		} else if (page.id === "slice") {
			await saveSliceStills(app);
		}
		await pageCard.setContent(pageCardOf({ app: name, ...page }));
		await pageCard.evaluate(() => document.fonts.ready);
		sizes.push(await savedAt(pageCard, TRIES_OF_PAGE, file));
	}
	for (const { slug, word, id, focus, at, scale } of pages) {
		const file = `${OUT}${slug}.jpg`;
		if (!isWanted(slug, file)) {
			continue;
		}
		const picture = await drawnIn(app, id, { scale, height: 1260, at });
		const looks = scale
			? acrossOf({
					left: Math.round(600 - focus[0] * EXAMPLE.width * scale),
					top: Math.round(315 - focus[1] * EXAMPLE.height * scale),
				})
			: besideOf(focus[0]);
		await card.setContent(cardOf({ app: name, word, picture, looks }));
		await fitName(card);
		// One across the whole card stays where it was put.
		const tries = scale ? TRIES.filter(({ zoom }) => zoom === 1) : TRIES;
		sizes.push(await savedAt(card, tries, file));
	}
	for (const { id, name: title, at, focus } of examples) {
		const file = `${EXAMPLES_OUT}${id}.jpg`;
		if (!isWanted(`examples/${id}`, file)) {
			continue;
		}
		// As wide as the card, twice as fine and made smaller by the browser, and a little cut above
		// and below, its focus as near the middle as it gets.
		const height = (SIZE.width * EXAMPLE.height) / EXAMPLE.width;
		const picture = await drawnIn(app, id, { height: height * 2, at });
		const top = Math.min(Math.max(SIZE.height / 2 - focus[1] * height, SIZE.height - height), 0);
		await card.setContent(exampleCardOf({ app: name, name: title, picture, top }));
		await card.evaluate(() => document.fonts.ready);
		sizes.push(await savedAt(card, TRIES_OF_EXAMPLE, file));
		await saveTile(card, id);
	}
	// Those that have a preview and no small picture yet.
	for (const { id } of examples) {
		if (!existsSync(`${TILES_OUT}${id}.webp`)) {
			await saveTile(card, id);
		}
	}
	const total = sizes.reduce((sum, size) => sum + size, 0);
	console.log(`${sizes.length} pictures, ${Math.round(total / 1000)} kB`);
} finally {
	await browser.close();
}

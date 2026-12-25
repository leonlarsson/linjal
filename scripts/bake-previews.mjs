#!/usr/bin/env node
/**
 * Writes the pictures links are previewed with, 1200 × 630:
 *
 * - public/og-patterns.jpg for the patterns' start page: its name beside a city and the page's own
 *   ready-made pictures of its kinds (`scripts/bake-start-page.mjs` makes those);
 * - public/og-overprint.jpg for the overprint page: its name beside three of its prints, and with it
 *   src/ui/overprint/offered.webp, the print it opens on, which the server sends;
 * - public/og-explore.jpg for Explore: its name beside the wall it opens on
 *   (`scripts/bake-explore.mjs` makes that);
 * - public/og-slice.jpg for the slice page: its name beside the picture it opens on, and with it
 *   src/ui/slice/pictures/, that picture for windows of a few shapes, which the server sends;
 * - src/ui/patternsHome/pictures/play/ for the row of those three on the patterns' start page;
 * - public/og-patterns/<slug>.jpg for the page about each kind: its name beside the example the page
 *   opens with, or over one of the preview's own (`doc/patternPages.ts` has all three);
 * - public/og-examples/<id>.jpg for each example in examples/patterns/: the example itself, as it
 *   opens, with its name in a corner.
 *
 * Pages missing from public/sitemap.xml are added to it, and what's there of an example that's gone
 * is taken out.
 *
 *   node scripts/bake-previews.mjs                 those that are missing
 *   node scripts/bake-previews.mjs patterns        the start page's again
 *   node scripts/bake-previews.mjs overprint       the overprint page's again
 *   node scripts/bake-previews.mjs explore         Explore's again
 *   node scripts/bake-previews.mjs slice           the slice page's again
 *   node scripts/bake-previews.mjs play            the start page's row again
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
const START_PAGE_OUT = `${ROOT}public/og-patterns.jpg`;
const OVERPRINT_OUT = `${ROOT}public/og-overprint.jpg`;
const EXPLORE_OUT = `${ROOT}public/og-explore.jpg`;
const OVERPRINT_STILL_OUT = `${ROOT}src/ui/overprint/offered.webp`;
const SLICE_OUT = `${ROOT}public/og-slice.jpg`;
const SLICE_STILLS_OUT = `${ROOT}src/ui/slice/pictures/`;
/** The rooms the slice page's first picture is made for, and how wide its file is, in pixels. */
const SLICE_STILLS = [
	{ name: "widest", width: 2700, height: 1000, across: 1500 },
	{ name: "wide", width: 1950, height: 1000, across: 1500 },
	{ name: "square", width: 1350, height: 1000, across: 1200 },
	{ name: "tall", width: 1000, height: 1250, across: 960 },
	{ name: "tallest", width: 1000, height: 1610, across: 900 },
];
const START_PAGE_PICTURES = `${ROOT}src/ui/patternsHome/pictures/`;
const PLAY_OUT = `${START_PAGE_PICTURES}play/`;
const WALL_PICTURES = `${ROOT}src/ui/explore/pictures/wall/`;
const EXAMPLES_OUT = `${ROOT}public/og-examples/`;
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

/** One picture that stands for all of them, and is sent the most: finer than the rest. */
const TRIES_OF_START_PAGE = [88, 82, 76, 70, 64].map((quality) => ({ quality, most: 200_000 }));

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

const wordsOf = ({ app, under = "Patterns", word, line = "Free vector<br>pattern generator" }) =>
	`<div class="words"><div class="app">${mark}${app}<span>${under}</span></div><h1>${word}</h1><p>${line}</p></div>`;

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

/** The large one on the start page's card, by its throw. */
const LARGE_ON_CARD = { kind: "isometricCity", seed: 33, asOf: 15 };

/** Beside it: kinds as unlike each other as they come. */
const KINDS_ON_CARD = [
	"nuIndustrial",
	"contours",
	"guilloche",
	"botanical",
	"opArt",
	"pixelLand",
	"heatmap",
	"weave",
];

const PRINTS_ON_CARD = ["poppy", "dozen", "noon", "signal"];

const readyMade = (path) =>
	`data:image/webp;base64,${readFileSync(`${START_PAGE_PICTURES}${path}.webp`).toString("base64")}`;

/** The start page's card: its name, and the pictures it opens with side by side up to the edges. */
const startPageCardOf = ({ app, large }) => `<!doctype html>
<style>
	${WORDS}
	.tiles { position: absolute; top: 0; right: 0; bottom: 0; left: 500px; display: grid; grid-template: repeat(4, 1fr) / repeat(3, 1fr); gap: 8px; }
	.tiles img { width: 100%; height: 100%; object-fit: cover; min-height: 0; }
	.tiles img:first-child { grid-area: 1 / 1 / 3 / 3; object-position: 78% 50%; }
</style>
<div class="tiles">${[large, ...KINDS_ON_CARD.map((kind) => readyMade(`kinds/${kind}`))]
	.map((src) => `<img src="${src}">`)
	.join("")}</div>
${wordsOf({ app, under: "", word: "Pattern<br>generator", line: "An infinite art<br>machine, free" })}`;

/** The overprint page's card: its name, and prints in two columns, one further up, off the edges. */
const overprintCardOf = ({ app, prints }) => `<!doctype html>
<style>
	${WORDS}
	.prints { position: absolute; top: 0; left: 500px; display: flex; gap: 20px; }
	.prints div { width: 350px; }
	.prints div:first-child { margin-top: 40px; }
	.prints div:last-child { margin-top: -180px; }
	.prints img { display: block; width: 100%; margin-bottom: 20px; }
</style>
<div class="prints">${[prints.slice(0, 2), prints.slice(2)]
	.map((column) => `<div>${column.map((print) => `<img src="${print}">`).join("")}</div>`)
	.join("")}</div>
${wordsOf({ app, under: "Patterns", word: "Overprint", line: "Patterns in<br>see-through inks" })}`;

/** Explore's first wall as the page has it in a window this large (`ExploreStage.module.css`). */
const wallOf = ({ width, height }) => {
	const gap = width * 0.017;
	const middle = { width: width * 0.58, height: (width * 0.58 * 9) / 16 };
	const left = (width - middle.width) / 2;
	const top = (height - middle.height) / 2;
	const small = { height: (height - gap) / 2, width: (((height - gap) / 2) * 16) / 9 };
	const beside = (y) => [
		{ ...small, x: left - gap - small.width, y },
		{ ...small, x: left + middle.width + gap, y },
	];
	const over = { ...middle, x: left, y: top - gap - middle.height };
	const under = { ...middle, x: left, y: top + middle.height + gap };
	const [upper, lower] = [beside(0), beside(small.height + gap)];
	const places = [
		{ ...middle, x: left, y: top },
		...[upper[0], lower[0], over],
		...[upper[1], lower[1], under],
	];
	const wall = JSON.parse(readFileSync(`${ROOT}src/editor/exploreWall.json`, "utf8"));
	const pictures = wall.map(({ id }, index) => {
		const file = readFileSync(`${WALL_PICTURES}${id}-1600.webp`).toString("base64");
		const { x, y, ...size } = places[index];
		return `<img src="data:image/webp;base64,${file}" style="left: ${x}px; top: ${y}px; width: ${size.width}px; height: ${size.height}px">`;
	});
	return `<style>
		.wall { position: absolute; top: 0; width: ${width}px; height: ${height}px; overflow: hidden; }
		.wall img { position: absolute; }
	</style>
	<div class="wall">${pictures.join("")}</div>`;
};

/** Explore's card: its name, and its wall going on past the right edge. */
const exploreCardOf = ({ app }) => `<!doctype html>
<style>
	${WORDS}
	.wall { left: 500px; }
</style>
${wallOf({ width: 1130, height: 630 })}
${wordsOf({ app, word: "Explore", line: "Go into a pattern,<br>find others like it" })}`;

/** The slice page's card: its name on the dark, and the picture cut off beside it by one more line. */
const sliceCardOf = ({ app, picture }) => `<!doctype html>
<style>
	${WORDS}
	.picture { position: absolute; right: 0; top: 0; height: 630px; clip-path: polygon(130px 0, 100% 0, 100% 100%, 0 100%); }
</style>
<img class="picture" src="${picture}">
${wordsOf({ app, word: "Slice", line: "Draw a line, and<br>another world opens" })}`;

/**
 * The start page's three: prints side by side, the wall, and a picture that's cut, each going on
 * past the edges.
 */
const PLAY_CARDS = {
	overprint: {
		size: { width: 1500, height: 660 },
		contentOf: ({ prints }) => `
			<style>.prints { position: absolute; inset: 0; display: flex; justify-content: center; align-items: center; gap: 30px; }
			.prints img { width: 440px; }</style>
			<div class="prints">${prints.map((print) => `<img src="${print}">`).join("")}</div>`,
	},
	explore: {
		size: { width: 1000, height: 660 },
		contentOf: () => wallOf({ width: 1000, height: 660 }),
	},
	slice: {
		size: { width: 1000, height: 660 },
		contentOf: ({ slice }) => `<img src="${slice}" style="display: block; width: 1000px">`,
	},
};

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
		"patterns",
		"overprint",
		"explore",
		"slice",
		"play",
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
	mkdirSync(EXAMPLES_OUT, { recursive: true });
	for (const file of readdirSync(EXAMPLES_OUT)) {
		if (!examples.some(({ id }) => file === `${id}.jpg`)) {
			unlinkSync(`${EXAMPLES_OUT}${file}`);
		}
	}
	const card = await browser.newPage({ viewport: SIZE });
	const sizes = [];
	if (isWanted("patterns", START_PAGE_OUT)) {
		const large = await app.evaluate(async ({ kind, seed, asOf }) => {
			const { randomPattern } = await import("/src/doc/patterns.ts");
			const { docOfPicture, pictureAcross } = await import("/src/editor/patternLink.ts");
			const { buildDisplayList } = await import("/src/doc/displayList.ts");
			const { renderToCanvas } = await import("/src/render/drawCanvas.ts");
			const size = { width: 1920, height: 1080 };
			const doc = docOfPicture(pictureAcross(randomPattern(seed, kind, asOf), size));
			return renderToCanvas(buildDisplayList(doc, 0), 1).toDataURL("image/png");
		}, LARGE_ON_CARD);
		await card.setContent(startPageCardOf({ app: name, large }));
		await fitName(card, 360);
		sizes.push(await savedAt(card, TRIES_OF_START_PAGE, START_PAGE_OUT));
	}
	if (isWanted("overprint", OVERPRINT_OUT)) {
		const still = await printIn(app, "", 900, "image/webp");
		writeFileSync(OVERPRINT_STILL_OUT, Buffer.from(still.split(",")[1], "base64"));
		const prints = [];
		for (const id of PRINTS_ON_CARD) {
			prints.push(await printIn(app, id, 1050, "image/png"));
		}
		await card.setContent(overprintCardOf({ app: name, prints }));
		await fitName(card, 360);
		sizes.push(await savedAt(card, TRIES_OF_START_PAGE, OVERPRINT_OUT));
	}
	if (isWanted("explore", EXPLORE_OUT)) {
		await card.setContent(exploreCardOf({ app: name }));
		await fitName(card, 360);
		sizes.push(await savedAt(card, TRIES_OF_START_PAGE, EXPLORE_OUT));
	}
	if (isWanted("slice", SLICE_OUT)) {
		mkdirSync(SLICE_STILLS_OUT, { recursive: true });
		for (const { name: shape, ...size } of SLICE_STILLS) {
			const still = await sliceIn(app, { ...size, type: "image/webp" });
			writeFileSync(`${SLICE_STILLS_OUT}${shape}.webp`, Buffer.from(still.split(",")[1], "base64"));
		}
		const picture = await sliceIn(app, { width: 1200, height: 1000, across: 1512 });
		await card.setContent(sliceCardOf({ app: name, picture }));
		await fitName(card, 360);
		sizes.push(await savedAt(card, TRIES_OF_START_PAGE, SLICE_OUT));
	}
	if (isWanted("play", PLAY_OUT)) {
		const slice = await sliceIn(app, { width: 1515, height: 1000, across: 2000 });
		const prints = [];
		for (const id of ["noon", "poppy", "signal"]) {
			prints.push(await printIn(app, id, 880, "image/png"));
		}
		mkdirSync(PLAY_OUT, { recursive: true });
		const wide = await browser.newPage();
		for (const [id, { size, contentOf }] of Object.entries(PLAY_CARDS)) {
			await wide.setViewportSize(size);
			await wide.setContent(
				`<!doctype html><style>body { margin: 0; background: #101011; }</style>${contentOf({ prints, slice })}`,
			);
			const png = await wide.screenshot();
			// The browser writes webp from a canvas, not from a page.
			const webp = await wide.evaluate(
				async (src) => {
					const image = new Image();
					image.src = src;
					await image.decode();
					const canvas = document.createElement("canvas");
					[canvas.width, canvas.height] = [image.width, image.height];
					canvas.getContext("2d").drawImage(image, 0, 0);
					return canvas.toDataURL("image/webp", 0.84);
				},
				`data:image/png;base64,${png.toString("base64")}`,
			);
			const file = Buffer.from(webp.split(",")[1], "base64");
			writeFileSync(`${PLAY_OUT}${id}.webp`, file);
			console.log(`play/${id}.webp, ${Math.round(file.length / 1000)} kB`);
			sizes.push(file.length);
		}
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
	}
	const total = sizes.reduce((sum, size) => sum + size, 0);
	console.log(`${sizes.length} pictures, ${Math.round(total / 1000)} kB`);
} finally {
	await browser.close();
}

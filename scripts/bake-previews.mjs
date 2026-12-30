#!/usr/bin/env node
/**
 * Writes the pictures links are previewed with, laid out by `previewTemplate.mjs`.
 * Needs the dev server.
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

import { noteLooks } from "./bakedLooks.mjs";
import {
	ART_LEFT,
	cardColorsOf,
	fitCard,
	font,
	previewCard,
	CARD_SIZE as SIZE,
} from "./previewTemplate.mjs";

const ROOT = new URL("../", import.meta.url).pathname;
const OUT = `${ROOT}public/og-patterns/`;
const ART = `${ROOT}scripts/preview-art/`;
const OVERPRINT_STILL_OUT = `${ROOT}src/ui/overprint/offered.webp`;
const SLICE_STILLS_OUT = `${ROOT}src/ui/slice/pictures/`;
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
const TEMPLATES_OUT = `${ROOT}public/og-templates/`;
const FINISHES_OUT = `${ROOT}public/og-finishes/`;
const TILES_OUT = `${ROOT}public/example-tiles/`;
const TILE = { width: 560, height: 315, left: 120, across: 960, quality: 0.6 };
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const EXAMPLE = { width: 1920, height: 1080 };
/** A kind's is as large as a page's own, and there are many: smaller files, but for the finest. */
const TRIES_OF_KIND = [
	...[88, 84, 80, 76, 72, 68, 64].map((quality) => ({ quality, most: 300_000 })),
	...[64, 58, 52].map((quality) => ({ quality, most: 580_000 })),
];

/**
 * An example is shown whole, however fine it is, and there are many.
 * So each is as small as still looks well.
 */
const TRIES_OF_EXAMPLE = [
	...[78, 70, 62, 54].map((quality) => ({ quality, most: 42_000 })),
	...[48, 42, 36, 30].map((quality) => ({ quality, most: 60_000 })),
	...[26, 22, 18].map((quality) => ({ quality, most: 85_000 })),
];

/**
 * A page's own picture stands for all of it.
 * So it's twice as large as the rest and as fine as a chat app still takes, to be looked into closely.
 */
const PAGE_SCALE = 2;
const TRIES_OF_PAGE = [94, 92, 90, 88, 86, 84, 82, 80, 77, 74, 70].map((quality) => ({
	quality,
	most: 580_000,
}));

/**
 * The pages with art of their own, by its file in scripts/preview-art/, and what's written on it.
 * `previewTemplate.mjs` says the rest.
 * A page that a pattern can stand for needs no art: see how the kinds' cards are made of an example.
 */
const PAGE_CARDS = [
	{
		id: "home",
		file: "og",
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
		id: "pixels",
		file: "og-pixels",
		ink: "#ffe9b0",
		word: "Pixel art",
		line: "Draw and animate<br>pixel by pixel",
	},
	{
		id: "patterns",
		file: "og-patterns",
		word: "Patterns",
		line: "Every kind of pattern,<br>each yours to change",
	},
	{
		id: "generator",
		file: "og-generator",
		word: "Pattern<br>generator",
		line: "An infinite art machine, free",
	},
	{
		id: "pattern-editor",
		file: "og-pattern-editor",
		word: "Pattern<br>editor",
		line: "Change every part<br>and set it moving",
	},
	{
		id: "overprint",
		file: "og-overprint",
		ink: "#14204d",
		within: "Patterns",
		word: "Overprint",
		line: "Print one pattern<br>over another",
	},
	{
		id: "finishes",
		file: "og-finishes",
		within: "Patterns",
		word: "Finishes",
		line: "One pattern,<br>many looks",
	},
	{
		id: "explore",
		file: "og-explore",
		within: "Patterns",
		word: "Explore",
		line: "Go into a pattern and<br>find more like it",
	},
	{
		id: "slice",
		file: "og-slice",
		within: "Patterns",
		word: "Slice",
		line: "Cut one pattern open<br>with another",
	},
];

const asked = process.argv.slice(2);
/** The mark without the dark tile it stands on as an icon, which would show over a picture. */
const mark = readFileSync(`${ROOT}public/favicon.svg`, "utf8").replace(/<rect[^>]*\/>/, "");

const sliceIn = (app, { which = 0, width, height, across, type = "image/png", quality = 0.72 }) =>
	app.evaluate(
		async (of) => {
			const { composedSlice } = await import("/src/editor/slice/slicesComposed.ts");
			const { docOfSlice } = await import("/src/doc/slice/docOfSlice.ts");
			const { exportDoc } = await import("/src/render/exports/index.ts");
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
			const { OFFERED_PRINTS } = await import("/src/editor/overprint/offeredPrints.ts");
			const { docOfOverprint } = await import("/src/doc/print/overprint.ts");
			const { buildDisplayList } = await import("/src/doc/display/buildDisplayList.ts");
			const { renderToCanvas } = await import("/src/render/canvas/drawCanvas.ts");
			const { print } = OFFERED_PRINTS.find((one) => one.id === of.id) ?? OFFERED_PRINTS[0];
			const list = buildDisplayList(docOfOverprint(print), 0);

			return renderToCanvas(list, of.width / print.width).toDataURL(of.type, 0.86);
		},
		{ id, width, type },
	);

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

/**
 * The site map with every page about patterns in it: the kinds', the finishes' and the examples'.
 * Each is listed with its picture, for a search for pictures.
 */
const withPages = (map, url, slugs, finishes, addresses) => {
	const imageOf = (file) => `<image:image><image:loc>${url}${file}</image:loc></image:image>`;
	const lineOf = (path, file) =>
		`\t<url><loc>${url}/patterns/${path}</loc>${file ? imageOf(file) : ""}</url>`;
	const pathOf = (line) => line.match(/<loc>[^<]*\/patterns\/([^<]+)</)?.[1];
	const pictureOf = (path) =>
		slugs.includes(path) ? `/kind-pages/${path}-1920.webp` : `/og-${path}.jpg`;
	const lines = map.split("\n");
	const others = lines.filter((line) => !pathOf(line));
	const listed = lines
		.map(pathOf)
		.filter((path) => path && !["examples", "finishes"].includes(path) && !path.includes("/"));
	const kinds = [...new Set([...listed, ...slugs])].map((path) => lineOf(path, pictureOf(path)));
	const examples = addresses.map((path) => lineOf(path, `/og-examples/${path.split("/")[1]}.jpg`));
	const at = others.findIndex((line) => line.includes("/patterns<")) + 1;

	return [
		...others.slice(0, at),
		...kinds,
		lineOf("finishes", "/og-finishes.jpg"),
		...finishes.map((slug) => lineOf(`finishes/${slug}`, `/finish-pages/${slug}-1920.webp`)),
		lineOf("examples"),
		...examples,
		...others.slice(at),
	].join("\n");
};

/** The site map with its own picture beside each template. */
const withTemplatePictures = (map, url) =>
	map.replace(
		/<url><loc>([^<]*\/template\/([^<]+))<\/loc>.*<\/url>/g,
		(_, address, id) =>
			`<url><loc>${address}</loc><image:image><image:loc>${url}/og-templates/${id}.jpg</image:loc></image:image></url>`,
	);

/** Run in the app's page: a template's picture as it opens, as large as fits a card. */
const templateIn = (app, id) =>
	app.evaluate(
		async ({ id, room }) => {
			const { TEMPLATES } = await import("/src/ui/shell/templates.ts");
			const { exportDoc } = await import("/src/render/exports/index.ts");
			const { openingTimeOf } = await import("/src/render/playing/openingTime.ts");
			const { create, ground } = TEMPLATES.find((one) => one.id === id);
			const doc = create();
			// A wide one fills the card's width and loses a little of its height; any other is shown whole.
			const isWide = doc.width / doc.height > 1.5;
			const shown = isWide ? room.width / doc.width : room.height / doc.height;
			const png = await exportDoc(doc, {
				format: "png",
				scale: 2 * shown,
				time: openingTimeOf(doc),
			});
			const picture = await new Promise((resolve) => {
				const reader = new FileReader();
				reader.onload = () => resolve(reader.result);
				reader.readAsDataURL(png);
			});

			return { picture, ground, fit: isWide ? "cover" : "contain" };
		},
		{ id, room: SIZE },
	);

/** Run in the app's page: an example's picture as a data URL, so large and so far into its loop. */
const drawnIn = (app, id, { scale, height, at }) =>
	app.evaluate(
		async (of) => {
			const { pictureOfExample, PATTERN_EXAMPLES } = await import(
				"/src/editor/examples/patternExamples.ts"
			);
			const { docOfPicture } = await import("/src/editor/patterns/patternLink.ts");
			const { exportDoc } = await import("/src/render/exports/index.ts");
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

const savedAt = async (card, tries, file) => {
	let bytes;

	for (const { quality, most } of tries) {
		bytes = await card.screenshot({ type: "jpeg", quality });

		if (bytes.length <= most) {
			break;
		}
	}

	writeFileSync(file, bytes);
	console.log(`${file.slice(`${ROOT}public/`.length)}, ${Math.round(bytes.length / 1000)} kB`);

	return bytes.length;
};

/** Where an example's picture lies on a card, so its focus is in the middle of the room it has. */
const styleOfArt = (shown, focus) => {
	const [left, top] = [
		[SIZE.width - ART_LEFT, EXAMPLE.width, focus[0]],
		[SIZE.height, EXAMPLE.height, focus[1]],
	].map(([room, size, middle]) =>
		Math.round(Math.min(0, Math.max(room - size * shown, room / 2 - middle * size * shown))),
	);

	return `left: ${left}px; top: ${top}px; width: ${EXAMPLE.width * shown}px`;
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

try {
	const app = await browser.newPage();
	await app.goto(`${baseURL}/patterns`);
	const { name, url, pages, finishes, examples, templates } = await app.evaluate(async () => {
		const { APP_NAME, APP_URL } = await import("/src/lib/app.ts");
		const { PATTERN_KIND_PAGES } = await import("/src/doc/patterns/kindPages.ts");
		const { addressOfExample } = await import("/src/doc/patterns/pages.ts");
		const { patternKindOf } = await import("/src/doc/patterns/kinds/kinds.ts");
		const { openingOfKind, ownPreviewOfKind } = await import(
			"/src/editor/patterns/kindShowcase.ts"
		);
		const { PATTERN_EXAMPLES, pictureOfExample } = await import(
			"/src/editor/examples/patternExamples.ts"
		);
		const { shownFromOf } = await import("/src/editor/examples/exampleLinks.ts");

		const { TEMPLATES } = await import("/src/ui/shell/templates.ts");
		const { FINISH_PAGES } = await import("/src/doc/finishes/finishPages.ts");
		const { finishNameOf } = await import("/src/doc/finishes/finishSettings.ts");
		const { finishedExamplesOf } = await import("/src/editor/patterns/finishShowcase.ts");

		return {
			name: APP_NAME,
			finishes: Object.entries(FINISH_PAGES).map(([kind, { slug }]) => {
				const [{ example, focus = [0.5, 0.5] }] = finishedExamplesOf(kind);
				const { colors, finishes } = example.settings;
				const [{ paperColor, color }] = finishes;

				return {
					slug,
					word: finishNameOf({ kind }),
					colors: kind === "ink" ? [paperColor, color] : colors,
					focus,
				};
			}),
			templates: TEMPLATES.map(({ id }) => id),
			url: APP_URL,
			pages: Object.entries(PATTERN_KIND_PAGES).map(([kind, { slug }]) => {
				const own = ownPreviewOfKind(kind);
				const { example, opensAt = 0, focus = [0.5, 0.5] } = own ?? openingOfKind(kind);

				return {
					slug,
					word: patternKindOf(kind).name,
					id: example.id,
					colors: pictureOfExample(example).settings.colors,
					focus,
					at: own ? (own.at ?? 0) : opensAt,
					scale: own?.scale,
					runsUnderWords: own?.runsUnderWords,
					ink: own?.ink,
				};
			}),
			examples: PATTERN_EXAMPLES.map((example) => {
				const { opensAt = 0, focus = [0.5, 0.5] } = shownFromOf(example);
				const address = addressOfExample(example).replace("/patterns/", "");

				return { id: example.id, name: example.name, address, at: opensAt, focus };
			}).sort((one, other) => (one.id < other.id ? -1 : 1)),
		};
	});
	const addressed = [
		...PAGE_CARDS.map(({ id }) => id),
		...pages.map(({ slug }) => slug),
		...finishes.map(({ slug }) => `finishes/${slug}`),
		...examples.map(({ id }) => `examples/${id}`),
		...templates.map((id) => `templates/${id}`),
	];
	const unknown = asked.filter((one) => one !== "--all" && !addressed.includes(one));

	if (unknown.length > 0) {
		throw new Error(
			`None of the pages', kinds', finishes', examples' or templates': ${unknown.join(", ")}`,
		);
	}

	const isWanted = (address, file) =>
		asked.length === 0 ? !existsSync(file) : asked.includes("--all") || asked.includes(address);
	const mapFile = `${ROOT}public/sitemap.xml`;
	writeFileSync(
		mapFile,
		withPages(
			withTemplatePictures(readFileSync(mapFile, "utf8"), url),
			url,
			pages.map(({ slug }) => slug),
			finishes.map(({ slug }) => slug),
			examples.map(({ address }) => address),
		),
	);
	mkdirSync(OUT, { recursive: true });
	mkdirSync(TEMPLATES_OUT, { recursive: true });
	mkdirSync(FINISHES_OUT, { recursive: true });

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
	const made = [];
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

		const art = `data:image/webp;base64,${readFileSync(`${ART}${page.id}.webp`).toString("base64")}`;
		await pageCard.setContent(previewCard({ app: name, art, ...page }));
		await fitCard(pageCard);
		sizes.push(await savedAt(pageCard, TRIES_OF_PAGE, file));
	}

	for (const { slug, word, id, colors, focus, at, scale, runsUnderWords, ink } of pages) {
		const file = `${OUT}${slug}.jpg`;

		if (!isWanted(slug, file)) {
			continue;
		}

		const shown = scale ?? SIZE.height / EXAMPLE.height;
		const picture = await drawnIn(app, id, { scale: shown * PAGE_SCALE, at });
		await pageCard.setContent(
			previewCard({
				app: name,
				within: "Patterns",
				word,
				line: "Free vector<br>pattern generator",
				picture,
				style: styleOfArt(shown, focus),
				runsUnderWords,
				...cardColorsOf(colors),
				...(ink ? { ink } : {}),
			}),
		);
		await fitCard(pageCard);
		sizes.push(await savedAt(pageCard, TRIES_OF_KIND, file));
		made.push(file.slice(ROOT.length));
	}

	// Of the picture across the top of its page, which `bake-kind-pages.mjs` makes.
	for (const { slug, word, colors, focus } of finishes) {
		const file = `${FINISHES_OUT}${slug}.jpg`;

		if (!isWanted(`finishes/${slug}`, file)) {
			continue;
		}

		const picture = readFileSync(`${ROOT}public/finish-pages/${slug}-1920.webp`);
		await pageCard.setContent(
			previewCard({
				app: name,
				within: "Patterns",
				word,
				line: "A finish for<br>any pattern",
				picture: `data:image/webp;base64,${picture.toString("base64")}`,
				style: styleOfArt(SIZE.height / EXAMPLE.height, focus),
				...cardColorsOf(colors),
			}),
		);
		await fitCard(pageCard);
		sizes.push(await savedAt(pageCard, TRIES_OF_KIND, file));
		made.push(file.slice(ROOT.length));
	}

	for (const { id, name: title, at, focus } of examples) {
		const file = `${EXAMPLES_OUT}${id}.jpg`;

		if (!isWanted(`examples/${id}`, file)) {
			continue;
		}

		const height = (SIZE.width * EXAMPLE.height) / EXAMPLE.width;
		const picture = await drawnIn(app, id, { height: height * 2, at });
		const top = Math.min(Math.max(SIZE.height / 2 - focus[1] * height, SIZE.height - height), 0);
		await card.setContent(exampleCardOf({ app: name, name: title, picture, top }));
		await card.evaluate(() => document.fonts.ready);
		sizes.push(await savedAt(card, TRIES_OF_EXAMPLE, file));
		await saveTile(card, id);
		made.push(file.slice(ROOT.length));
	}

	for (const id of templates) {
		const file = `${TEMPLATES_OUT}${id}.jpg`;

		if (!isWanted(`templates/${id}`, file)) {
			continue;
		}

		const { picture, ground, fit } = await templateIn(app, id);
		await card.setContent(
			`<body style="margin: 0; background: ${ground}"><img src="${picture}" style="display: block; width: 100vw; height: 100vh; object-fit: ${fit}">`,
		);
		await card.evaluate(() => document.querySelector("img").decode());
		sizes.push(await savedAt(card, TRIES_OF_KIND, file));
	}

	// Those that have a preview and no small picture yet.
	for (const { id } of examples) {
		if (!existsSync(`${TILES_OUT}${id}.webp`)) {
			await saveTile(card, id);
		}
	}

	await noteLooks(app, made);
	const total = sizes.reduce((sum, size) => sum + size, 0);
	console.log(`${sizes.length} pictures, ${Math.round(total / 1000)} kB`);
} finally {
	await browser.close();
}

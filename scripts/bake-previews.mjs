#!/usr/bin/env node
/**
 * Writes public/og-patterns/<slug>.jpg, the picture a link to a kind's page is previewed with:
 * the kind's name beside the example its page opens with, or over one of the preview's own
 * (`doc/patternPages.ts` has all three).
 * Pages missing from public/sitemap.xml are added to it.
 *
 *   node scripts/bake-previews.mjs              those that are missing
 *   node scripts/bake-previews.mjs weave rings  these again
 *   node scripts/bake-previews.mjs --all        every one again
 *
 * Needs the dev server (`pnpm dev`, or E2E_BASE_URL). CHROMIUM is a path to a browser, where
 * Playwright has none of its own.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const ROOT = new URL("../", import.meta.url).pathname;
const OUT = `${ROOT}public/og-patterns/`;
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const SIZE = { width: 1200, height: 630 };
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

const asked = process.argv.slice(2);
const font = readFileSync(
	`${ROOT}node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2`,
).toString("base64");
/** The mark without the dark tile it stands on as an icon, which would show over a picture. */
const mark = readFileSync(`${ROOT}public/favicon.svg`, "utf8").replace(/<rect[^>]*\/>/, "");

/**
 * How a card looks, in the manner of `public/og-patterns.png`: the words on near black, the picture
 * beside them, further to the right where what to see in it (`focus`, from the left) would lie under them,
 * and to the left, as far as it still fills the card, where that lies at its right.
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

const cardOf = ({ app, word, picture, looks }) => `<!doctype html>
<style>
	@font-face { font-family: Inter; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); }
	* { margin: 0; box-sizing: border-box; }
	body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #050608; color: #fff; font-family: Inter; }
	img { position: absolute; }
	.shade { position: absolute; inset: 0; }
	${looks}
	.words { position: absolute; left: 85px; top: 50%; transform: translateY(-50%); }
	.app { display: flex; align-items: center; gap: 20px; margin-left: -5px; font-size: 42px; font-weight: 600; letter-spacing: -0.02em; white-space: nowrap; }
	.app svg { width: 58px; height: 58px; }
	.app span { margin-left: -12px; color: #a9adb5; font-weight: 500; }
	h1 { width: max-content; margin: 26px 0 28px; font-size: 88px; line-height: 1.05; font-weight: 700; letter-spacing: -0.035em; }
	p { color: #e4e6ea; font-size: 34px; line-height: 1.3; }
</style>
<img src="${picture}">
<div class="shade"></div>
<div class="words"><div class="app">${mark}${app}<span>Patterns</span></div><h1>${word}</h1><p>Free wallpaper and<br>background generator</p></div>`;

/** The site map with every page in it, a new one after the last that's there. */
const withPages = (map, slugs) =>
	slugs.reduce((so, slug) => {
		const pages = [...so.matchAll(/\t<url><loc>(.*\/patterns\/)([^<]+)<\/loc><\/url>\n/g)];
		const last = pages.at(-1);
		if (!last || pages.some(([, , listed]) => listed === slug)) {
			return so;
		}
		const end = last.index + last[0].length;
		return `${so.slice(0, end)}\t<url><loc>${last[1]}${slug}</loc></url>\n${so.slice(end)}`;
	}, map);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
	const app = await browser.newPage();
	await app.goto(`${baseURL}/patterns`);
	const { name, pages } = await app.evaluate(async () => {
		const { APP_NAME } = await import("/src/lib/app.ts");
		const { PATTERN_KIND_PAGES } = await import("/src/doc/patternPages.ts");
		const { patternKindOf } = await import("/src/doc/patterns.ts");
		return {
			name: APP_NAME,
			pages: Object.entries(PATTERN_KIND_PAGES).map(([kind, { slug }]) => ({
				kind,
				slug,
				word: patternKindOf(kind).name,
			})),
		};
	});
	const unknown = asked.filter((one) => one !== "--all" && !pages.some(({ slug }) => slug === one));
	if (unknown.length > 0) {
		throw new Error(`No kind's page is called ${unknown.join(", ")}`);
	}
	const wanted = pages.filter(({ slug }) =>
		asked.length === 0
			? !existsSync(`${OUT}${slug}.jpg`)
			: asked.includes("--all") || asked.includes(slug),
	);
	const mapFile = `${ROOT}public/sitemap.xml`;
	const map = readFileSync(mapFile, "utf8");
	writeFileSync(
		mapFile,
		withPages(
			map,
			pages.map(({ slug }) => slug),
		),
	);
	mkdirSync(OUT, { recursive: true });
	const card = await browser.newPage({ viewport: SIZE });
	let total = 0;
	for (const { kind, slug, word } of wanted) {
		const { picture, focus, place } = await app.evaluate(async (of) => {
			const { openingOfKind, ownPreviewOfKind } = await import("/src/editor/kindShowcase.ts");
			const { pictureOfExample } = await import("/src/editor/patternExamples.ts");
			const { docOfPicture } = await import("/src/editor/patternLink.ts");
			const { exportDoc } = await import("/src/render/exports.ts");
			const own = ownPreviewOfKind(of);
			const { example, opensAt = 0, focus = [0.5, 0.5] } = own ?? openingOfKind(of);
			const at = own ? (own.at ?? 0) : opensAt;
			const doc = docOfPicture(pictureOfExample(example));
			const png = await exportDoc(doc, {
				format: "png",
				scale: own ? own.scale : 1260 / doc.height,
				time: at * example.seconds,
			});
			const picture = await new Promise((resolve) => {
				const reader = new FileReader();
				reader.onload = () => resolve(reader.result);
				reader.readAsDataURL(png);
			});
			const place = own && {
				left: Math.round(600 - focus[0] * doc.width * own.scale),
				top: Math.round(315 - focus[1] * doc.height * own.scale),
			};
			return { picture, focus: focus[0], place };
		}, kind);
		const looks = place ? acrossOf(place) : besideOf(focus);
		await card.setContent(cardOf({ app: name, word, picture, looks }));
		await card.evaluate(async () => {
			await document.fonts.ready;
			// A long name is set smaller, so it stays on the dark.
			const title = document.querySelector("h1");
			title.style.fontSize = `${Math.min(88, (88 * 430) / title.offsetWidth)}px`;
		});
		let bytes;
		// One across the whole card stays where it was put.
		const tries = place ? TRIES.filter(({ zoom }) => zoom === 1) : TRIES;
		for (const { zoom, quality, most } of tries) {
			await card.evaluate((to) => document.body.style.setProperty("--zoom", to), zoom);
			bytes = await card.screenshot({ type: "jpeg", quality });
			if (bytes.length <= most) {
				break;
			}
		}
		writeFileSync(`${OUT}${slug}.jpg`, bytes);
		total += bytes.length;
		console.log(`${slug}.jpg, ${Math.round(bytes.length / 1000)} kB`);
	}
	console.log(`${wanted.length} pictures, ${Math.round(total / 1000)} kB`);
} finally {
	await browser.close();
}

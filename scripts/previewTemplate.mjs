/**
 * The one template of the pictures links are previewed with, so every page's look alike.
 * What's here is what they share.
 * `bake-previews.mjs` says what each one holds.
 */
import { readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url).pathname;

export const CARD_SIZE = { width: 1200, height: 630 };

/** Where the art starts: the words keep to the left of it. */
export const ART_LEFT = 590;

const INSET = 56;
const WIDEST_NAME = ART_LEFT - INSET - 28;
const NAME_SIZE = 108;

/** The app's own pictures' colors: the ground they lie on, and the words on it. */
export const CARD_COLORS = { ground: "#1a2660", ink: "#ffe9c7" };

const LEAST_CONTRAST = 6;

/** The interface's font, as CSS takes it. */
const font = readFileSync(
	`${ROOT}node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2`,
).toString("base64");

/** The mark without the dark tile it stands on as an icon, which would show over a picture. */
const coloredMark = readFileSync(`${ROOT}public/favicon.svg`, "utf8").replace(/<rect[^>]*\/>/, "");
/** The same in the color of the words beside it. */
const mark = coloredMark.replace(/(stroke|fill)="#[0-9a-fA-F]{3,6}"/g, '$1="currentColor"');

const lightnessOf = (hex) => {
	const [red, green, blue] = [1, 3, 5].map((at) => {
		const share = Number.parseInt(hex.slice(at, at + 2), 16) / 255;

		return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
	});

	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrastOf = (one, other) => {
	const [light, dark] = [lightnessOf(one), lightnessOf(other)].sort((a, b) => b - a);

	return (light + 0.05) / (dark + 0.05);
};

/** A pattern's own colors as a card's. */
export const cardColorsOf = (colors) => {
	const [ground, ...rest] = colors.map((color) => color.slice(0, 7));
	const strongestOf = (inks) =>
		inks.reduce((best, ink) => (contrastOf(ink, ground) > contrastOf(best, ground) ? ink : best));
	const own = strongestOf(rest.length > 0 ? rest : [ground]);

	return {
		ground,
		ink: contrastOf(own, ground) >= LEAST_CONTRAST ? own : strongestOf(["#ffffff", "#0b0d12"]),
	};
};

/** A card as a page to take a picture of, for a link's preview. */
export const previewCard = ({
	app,
	within,
	word,
	line,
	art,
	picture,
	style = "",
	runsUnderWords = false,
	ground = CARD_COLORS.ground,
	ink = CARD_COLORS.ink,
}) => `<!doctype html>
<style>
	@font-face { font-family: Inter; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); }
	* { margin: 0; box-sizing: border-box; }
	body { position: relative; width: ${CARD_SIZE.width}px; height: ${CARD_SIZE.height}px; overflow: hidden; background: ${ground}; color: ${ink}; font-family: Inter; letter-spacing: -0.02em; }
	img { position: absolute; max-width: none; }
	.art { left: 0; top: 0; width: 100%; }
	.beside { position: absolute; inset: 0 0 0 ${ART_LEFT}px; ${runsUnderWords ? "" : "overflow: hidden; "}}
	.app { position: absolute; left: ${INSET}px; top: 48px; display: flex; align-items: center; gap: 12px; font-size: 34px; font-weight: 600; }
	.app svg { width: ${word ? 46 : 78}px; height: ${word ? 46 : 78}px; }
	.app span { margin-left: -3px; font-weight: 400; }
	.words { position: absolute; left: ${INSET}px; bottom: 50px; }
	h1 { margin-left: -5px; font-size: ${NAME_SIZE}px; line-height: 0.96; font-weight: 600; letter-spacing: -0.055em; }
	p { margin-top: 18px; font-size: 30px; line-height: 1.3; }
</style>
${art ? `<img class="art" src="${art}">` : ""}
${picture ? `<div class="beside"><img src="${picture}" style="${style}"></div>` : ""}
<div class="app">${mark}${word ? app : ""}${within ? `<span>${within}</span>` : ""}</div>
<div class="words"><h1>${word ?? app}</h1><p>${line}</p></div>`;

/** An example as a card: its picture all over it, with its name and whose it is at the foot. */
export const exampleCard = ({ app, within, name, picture, top = 0 }) => `<!doctype html>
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
<div class="label">${coloredMark}<h1>${name}</h1><p>${app} ${within}</p></div>`;

/** Once it's shown: a name stays on one line where that fits left of the art. */
export const fitCard = (card) =>
	card.evaluate(
		async ({ widest, size }) => {
			await document.fonts.ready;
			const name = document.querySelector("h1");
			name.style.width = "max-content";

			if (name.offsetWidth > widest) {
				name.style.width = "min-content";
			}

			name.style.fontSize = `${Math.min(size, (size * widest) / name.offsetWidth)}px`;
		},
		{ widest: WIDEST_NAME, size: NAME_SIZE },
	);

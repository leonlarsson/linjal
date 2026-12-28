/**
 * The one template of the pictures links are previewed with, so every page's look alike: the mark
 * and the app's name at the top left ("Linjal Patterns" within the patterns), the page's name large
 * at the bottom left with a line under it, and the art at the right, all on one flat color.
 *
 * What's here is what they share; `bake-previews.mjs` says what each one holds. Measured in the
 * px of a 1200 × 630 card, however large it's saved.
 */
import { readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url).pathname;

export const CARD_SIZE = { width: 1200, height: 630 };

/** Where the art starts: the words keep to the left of it. */
export const ART_LEFT = 590;

/** How far in the words are, and how wide a name may be. */
const INSET = 56;
const WIDEST_NAME = ART_LEFT - INSET - 28;
const NAME_SIZE = 108;

/** The app's own pictures' colors: the ground they lie on, and the words on it. */
export const CARD_COLORS = { ground: "#1a2660", ink: "#ffe9c7" };

/** How strongly words stand out from their ground, at the least. */
const LEAST_CONTRAST = 6;

/** The interface's font, as CSS takes it. */
export const font = readFileSync(
	`${ROOT}node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2`,
).toString("base64");

/** The mark without the dark tile it stands on as an icon, in the color of the words beside it. */
const mark = readFileSync(`${ROOT}public/favicon.svg`, "utf8")
	.replace(/<rect[^>]*\/>/, "")
	.replace(/(stroke|fill)="#[0-9a-fA-F]{3,6}"/g, '$1="currentColor"');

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

/**
 * A pattern's own colors as a card's: its ground, so the art goes on under the words, and of the
 * rest the one that stands out the most, or near white or near black where none does enough.
 */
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

/**
 * A card as a page to take a picture of.
 *
 * - `app`: the app's name; `within`: the part of it the page belongs to ("Patterns"), if any.
 * - `word`: the page's name, or nothing for the app's own card, which has the app's name large.
 * - `line`: what one does there, in one or two short lines (`<br>`).
 * - `art`: a picture that fills the card (its left side empty), or `picture`: one that's put at the
 *   right, `style` saying where; it's cut where the words' side begins unless it `runsUnderWords`.
 */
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

/**
 * Once it's shown: a name stays on one line where that fits left of the art, else it's a line to a
 * word, set smaller where one of them is too long.
 */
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

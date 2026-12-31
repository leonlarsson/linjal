import { describe, expect, it } from "vitest";

import { labOf, lightnessOf } from "#/lib/color";

import { rampStops } from "./gradientRamp";
import { MOST_COLORS } from "./gradientSchema";
import { palettesRound } from "./ownPalettes";

const ONE = {
	red: "#e4002b",
	coral: "#ff5a36",
	orange: "#ff8a00",
	yellow: "#ffd400",
	"neon yellow": "#e6ff00",
	lime: "#7ed321",
	green: "#00a651",
	"dark green": "#0b3d2e",
	teal: "#0a9396",
	"sky blue": "#4cc9f0",
	blue: "#1f6bff",
	navy: "#12224f",
	purple: "#7b2cbf",
	magenta: "#ff00a8",
	pink: "#ff9ec7",
	maroon: "#5c0a1e",
	"dark brown": "#3b2212",
	olive: "#7a7a1e",
	beige: "#d9c7a3",
	gray: "#808080",
	"light gray": "#d8dadd",
	black: "#000000",
	white: "#ffffff",
};

const SEVERAL = {
	"blue and orange": ["#1f6bff", "#ff8a00"],
	"red and green": ["#e4002b", "#00a651"],
	"purple and yellow": ["#7b2cbf", "#ffe14d"],
	"olive and beige": ["#7a7a1e", "#d9c7a3"],
	"black and white": ["#000000", "#ffffff"],
	"navy, teal and coral": ["#12224f", "#0a9396", "#ff5a36"],
	"plum, gold and mint": ["#5a1846", "#d4a017", "#a8e6cf"],
};

const SETS: [string, string[]][] = [
	...Object.entries(ONE).map(([name, color]): [string, string[]] => [name, [color]]),
	...Object.entries(SEVERAL),
];

const chromaOf = (color: string) => {
	const [, a, b] = labOf(color);

	return Math.hypot(a, b);
};

describe("palettes round someone's own colors", () => {
	it.each(SETS)("are a dozen or more for %s, each with the colors as they are", (_, given) => {
		const palettes = palettesRound(given);
		expect(palettes.length).toBeGreaterThanOrEqual(12);

		for (const { colors } of palettes) {
			const kept = colors.filter(({ isKept }) => isKept).map(({ color }) => color);
			expect([...kept].sort()).toEqual([...given].sort());
			expect(colors.length).toBeLessThanOrEqual(MOST_COLORS);
			expect(new Set(colors.map(({ id }) => id)).size).toBe(colors.length);
			expect([colors[0].at, colors.at(-1)?.at]).toEqual([0, 1]);
		}
	});

	it.each(SETS)("go from dark to light for %s", (_, given) => {
		for (const { colors } of palettesRound(given)) {
			const lights = rampStops({ colors, blend: "even" }, 24).map(lightnessOf);
			expect(lights[23] - lights[0]).toBeGreaterThan(0.14);

			for (const [i, light] of lights.slice(1).entries()) {
				expect(light - lights[i]).toBeGreaterThan(-0.09);
			}
		}
	});

	it("have rich color in the middle, and gray only where gray was given", () => {
		for (const [name, given] of SETS) {
			if (given.some((color) => chromaOf(color) < 0.09)) {
				continue;
			}

			for (const palette of palettesRound(given)) {
				const middle = rampStops({ colors: palette.colors, blend: "even" }, 21).slice(5, 14);
				const least = Math.min(...middle.map(chromaOf));
				expect(least, `${name}: ${palette.name}`).toBeGreaterThan(0.04);
			}
		}
	});

	it("are each another one", () => {
		for (const [, given] of SETS) {
			const written = palettesRound(given).map(({ colors }) => JSON.stringify(colors));
			expect(new Set(written).size).toBe(written.length);
		}
	});

	it("are the same whatever order the colors come in, and none for no colors", () => {
		expect(palettesRound(["#ff8a00", "#1f6bff"])).toEqual(palettesRound(["#1f6bff", "#ff8a00"]));
		expect(palettesRound([])).toEqual([]);
	});

	it("are there for as many colors as a gradient has", () => {
		const all = Object.values(ONE).slice(0, MOST_COLORS);

		for (let count = 4; count <= MOST_COLORS; count++) {
			const palettes = palettesRound(all.slice(0, count));
			expect(palettes.length).toBeGreaterThan(0);

			for (const { colors } of palettes) {
				expect(colors.length).toBeLessThanOrEqual(MOST_COLORS);
				expect(colors.filter(({ isKept }) => isKept)).toHaveLength(count);
			}
		}
	});
});

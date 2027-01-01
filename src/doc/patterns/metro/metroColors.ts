import { contrastOf, contrastOn, lightnessOf, mixColors } from "#/lib/color";
import { mod } from "#/lib/math";

import type { IBundledLine } from "./metroBundles";
import type { IMetroOptions } from "./metroSchema";

/** What each color of a set is for. */
export const metroInks = (colors: string[]) => {
	const [ground, ...rest] = colors;
	const plain = contrastOn(ground);
	const lines = rest.length > 0 ? rest : [plain];
	const strongest = [...lines].sort((a, b) => contrastOf(b, ground) - contrastOf(a, ground))[0];

	const isDark = lightnessOf(ground) < 0.5;

	return {
		ground,
		lines,
		/** An interchange is light with a dark rim, on a dark map too. */
		fill: isDark ? mixColors(plain, ground, 0.05) : ground,
		rim: isDark ? ground : mixColors(strongest, plain, 0.55),
		type: isDark ? mixColors(plain, ground, 0.08) : mixColors(strongest, plain, 0.7),
		// On a map that's nearly black only something lighter can lie under a line.
		shadow:
			lightnessOf(ground) < 0.12
				? mixColors(ground, "#ffffff", 0.24)
				: mixColors(ground, "#000000", isDark ? 0.5 : 0.2),
	};
};

/** What each line is drawn in: one no line beside it has, where there are enough. */
export const metroLineColors = (
	{ colors, metro }: Pick<IMetroOptions, "colors" | "metro">,
	lines: IBundledLine[],
): string[] => {
	const inks = metroInks(colors).lines;
	const onTrack = new Map<string, number[]>();
	/** How long each line runs beside each of the others. */
	const besideFor = lines.map(() => lines.map(() => 0));

	lines.forEach(({ route: { places } }, line) => {
		for (let i = 1; i < places.length; i++) {
			const [one, other] = [String(places[i - 1]), String(places[i])];
			const key = one < other ? `${one} ${other}` : `${other} ${one}`;
			const there = onTrack.get(key) ?? [];

			for (const earlier of there) {
				besideFor[line][earlier]++;
			}

			onTrack.set(key, [...there, line]);
		}
	});
	const used = inks.map(() => 0);
	const given: string[] = [];

	lines.forEach(({ route: { plan } }, line) => {
		const own = metro.lines.find(({ id }) => id === plan.id)?.color;
		const [best] = inks
			.map((color, i) => ({
				i,
				isTaken: given.reduce(
					(sum, one, other) => sum + (one === color ? besideFor[line][other] : 0),
					0,
				),
				inTurn: mod(i - line, inks.length),
			}))
			.sort((a, b) => a.isTaken - b.isTaken || used[a.i] - used[b.i] || a.inTurn - b.inTurn);

		if (!own) {
			used[best.i]++;
		}

		// With a line of its color beside it, it's drawn in another shade of that.
		const isShaded = best.isTaken > 0 && inks.length > 2;
		const shade = isShaded ? mixColors(inks[best.i], contrastOn(colors[0]), 0.4) : inks[best.i];
		given.push(own ?? shade);
	});

	return given;
};

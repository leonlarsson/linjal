import { turnOf } from "#/doc/patterns/coral/coralGrowth";
import { contourLines } from "#/doc/patterns/shared/marks";
import { simplified } from "#/doc/patterns/shared/parts";
import { mixColors, withAlpha } from "#/lib/color";
import { type TVec } from "#/lib/math";

import { slimLoop, type TMapSheet } from "../mapSheet";
import {
	drawCompassStar,
	drawGrid,
	drawRailways,
	drawRoads,
	drawTops,
	drawTravelers,
	drawTrees,
} from "../mapSigns";

import { nameTowns, out, trailsOver } from "./styleParts";

export const drawOldWorld = (sheet: TMapSheet) => {
	const { inks } = sheet;
	const amount = sheet.share("shading");
	sheet.tint(
		[0.2, 0.45].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.green, 0.12 + i * 0.12),
		})),
	);
	// The sea is lined along its shores, fainter and further apart as it goes out.
	const sea = mixColors(inks.paper, inks.water, 0.5);
	sheet.flood([sea], { color: inks.ink, width: 2.4 });
	const out_ = [0.022, 0.05, 0.085, 0.13, 0.19, 0.27];
	out_.forEach((deep, i) => {
		for (const { spots, isClosed } of contourLines(sheet.land.grid, sheet.sea - deep)) {
			if (spots.length > 8) {
				sheet.line(isClosed ? slimLoop(spots, 0.5) : simplified(spots, 0.5), {
					color: withAlpha(inks.ink, 0.6 - i * 0.085),
					width: 0.9,
					isClosed,
					isSmooth: true,
				});
			}
		}
	});
	sheet.contours(inks.relief, { opacity: 0.6 });
	sheet.rivers(inks.ink, 0.7);
	// Hills are drawn in strokes that run down them, thick at the top.
	const strokes: { spots: TVec[]; steep: number }[] = [];
	const random = sheet.random(900);
	const apart = Math.max(7.4, Math.sqrt((sheet.width * sheet.height) / 16_000));
	const [columns, rows] = [Math.ceil(sheet.width / apart), Math.ceil(sheet.height / apart)];

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const [jx, jy, long] = [random(), random(), random()];
			const at: TVec = [(c + jx - columns / 2) * apart, (r + jy - rows / 2) * apart];

			if (!sheet.isDry(at)) {
				continue;
			}

			const [sx, sy] = sheet.slopeAt(...at);
			const steep = Math.sqrt(sx * sx + sy * sy);
			const dark = steep * (1 - sheet.lightAt(...at) * 0.55);

			if (dark * amount < 0.24 + jx * 0.16) {
				continue;
			}

			const spots: TVec[] = [at];
			let [x, y] = at;

			for (let k = 0; k < 3; k++) {
				const [dx, dy] = sheet.slopeAt(x, y);
				const by = Math.sqrt(dx * dx + dy * dy) || 1;
				x -= (dx / by) * (2.6 + long * 2.4);
				y -= (dy / by) * (2.6 + long * 2.4);
				spots.push([x, y]);
			}

			strokes.push({ spots, steep: dark });
		}
	}

	for (const { spots, steep } of strokes) {
		sheet.line(spots, {
			color: inks.ink,
			width: steep > 1.1 ? 1.5 : steep > 0.65 ? 1.15 : 0.8,
			isSmooth: true,
			isRound: true,
			widthShares: [1, 0.8, 0.5, 0.15],
		});
	}

	drawTrees(sheet, mixColors(inks.green, inks.ink, 0.35), 4, 12);
	drawGrid(sheet, { color: inks.ink, apart: 180, width: 0.6 });
	drawRailways(sheet, inks.ink);
	drawRoads(sheet, {
		casing: inks.ink,
		fill: inks.paper,
		minor: inks.ink,
		isMinorDashed: true,
		width: 1.6,
	});
	const towns = sheet.towns();
	const castles: TVec[][] = [];

	for (const { at, rank } of towns) {
		const s = [4, 5, 7][rank];
		castles.push(
			[
				[-1, 0.8],
				[-1, -0.5],
				[-0.6, -1.1],
				[-0.2, -0.5],
				[-0.2, -0.9],
				[0.2, -1.7],
				[0.6, -0.9],
				[0.6, -0.3],
				[1, -0.3],
				[1, 0.8],
			].map(([x, y]): TVec => [at[0] + x * s, at[1] + y * s]),
		);
		sheet.keep(at, s + 1, s * 1.6);
	}

	sheet.area(castles, inks.accent, { name: "Towns", line: { color: inks.ink, width: 0.8 } });

	// Lines from the compass over the sea, a voyage, and an X.
	const print = sheet.share("overprint");
	const wet = sheet.strewn(92, 60, 60).filter(
		(at) =>
			[0, 0.2, 0.4, 0.6, 0.8].every((share) => {
				const [x, y] = out(at, share, 42);

				return sheet.land.heightAt(x, y) < sheet.sea;
			}) &&
			Math.abs(at[0]) < sheet.width / 2 - 80 &&
			Math.abs(at[1]) < sheet.height / 2 - 80,
	);
	const star = wet[0] ?? [sheet.width / 2 - 90, 90 - sheet.height / 2];
	const voyages: TVec[][] = [];

	if (print > 0) {
		for (let i = 0; i < 16; i++) {
			sheet.line([out(star, i / 16, 56), out(star, i / 16, 2400)], {
				color: withAlpha(inks.ink, 0.16),
				width: 0.8,
			});
		}

		drawCompassStar(sheet, star, 48, { ink: inks.ink, paper: inks.paper, accent: inks.accent });
		const trails = trailsOver(sheet, 2, false);
		trails.slice(0, Math.round(2 * print)).forEach((trail) => {
			voyages.push(trail);
			sheet.line(simplified(trail, 0.9), { color: inks.accent, width: 2, dash: 4, gap: 3 });
			const end = trail[trail.length - 1];

			for (const way of [1, -1]) {
				sheet.line(
					[
						[end[0] - 8, end[1] - 8 * way],
						[end[0] + 9, end[1] + 7 * way],
					],
					{ color: inks.accent, width: 3.4, isRound: true },
				);
			}
		});
	}

	// Beasts and ships, where the sea is empty.
	wet.slice(1, 1 + Math.round(5 * sheet.share("symbols"))).forEach((at, i) => {
		if (!sheet.hasRoom(at, 24, 16)) {
			return;
		}

		sheet.keep(at, 24, 16);
		const drawn = (spots: TVec[], width = 1.4) =>
			sheet.line(
				spots.map(([x, y]): TVec => [at[0] + x, at[1] + y]),
				{ color: inks.ink, width, isSmooth: true, isRound: true },
			);

		if (i % 2 === 0) {
			// A serpent, its back out of the water in three humps.
			const hump = (x: number, half: number, up: number) =>
				drawn(
					Array.from({ length: 9 }, (_, k): TVec => {
						const [cos, sin] = turnOf(0.5 + k / 16);

						return [x + cos * half, 6 + sin * up];
					}),
					2.6,
				);
			hump(-4, 5, 13);
			hump(8, 4.4, 10);
			hump(18, 3.4, 6.5);
			drawn(
				[
					[-15, 6],
					[-16.5, -3],
					[-15.5, -11],
					[-19, -14.5],
					[-25, -11.5],
				],
				3,
			);
			drawn(
				[
					[-19, -11],
					[-24, -8.5],
				],
				1.2,
			);

			for (const y of [8, 11]) {
				drawn(
					Array.from({ length: 9 }, (_, k): TVec => [-24 + k * 6, y + (k % 2) * 1.6]),
					0.9,
				);
			}
		} else {
			drawn(
				[
					[-13, 3],
					[-9, 9],
					[8, 9],
					[14, 2],
				],
				1.8,
			);
			drawn(
				[
					[-13, 3],
					[14, 2],
				],
				1.6,
			);

			for (const [x, tall] of [
				[-6, 14],
				[3, 18],
			]) {
				drawn(
					[
						[x, 3],
						[x, -tall],
					],
					1.2,
				);
				drawn(
					[
						[x + 1, -tall + 1],
						[x + 9, -tall * 0.45],
						[x + 1, 0],
					],
					1.4,
				);
			}

			drawn(
				[
					[-20, 11],
					[-10, 12.5],
					[0, 11],
					[10, 12.5],
					[20, 11],
				],
				0.9,
			);
		}
	});
	nameTowns(sheet, inks.ink, { sizes: [10.5, 13, 18], gap: 9 });
	const [large] = sheet.places().towns;

	if (large && sheet.share("names") > 0.3 && wet[7]) {
		sheet.label(wet[7], [`The ${large.name} Sea`], {
			color: inks.ink,
			size: 20,
			halo: null,
			isCentered: true,
		});
	}

	drawTops(sheet, inks.ink, { size: 9, most: 5 });
	drawTravelers(sheet, voyages, {
		kind: "dot",
		color: inks.ink,
		size: 3.4,
		each: 1,
		line: inks.paper,
	});
};

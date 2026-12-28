import { turnOf } from "#/doc/patterns/coral/coralGrowth";
import { rampOf } from "#/doc/patterns/shared/shares";
import { mixColors, withAlpha } from "#/lib/color";
import { clamp, mod, type TVec } from "#/lib/math";

import { type TMapSheet } from "../mapSheet";
import { drawRailways, drawRoads } from "../signs/built";
import { drawTops } from "../signs/heights";
import { drawTrees } from "../signs/laidOver";
import { drawGrid } from "../signs/mapFrame";
import { drawTravelers } from "../signs/travelers";

import { nameTowns, trailsOver } from "./styleParts";

/** Sheets of paper cut to the land's outlines and stacked, each throwing a shadow on the last. */
export const drawCutPaper = (sheet: TMapSheet) => {
	const { inks, options, own } = sheet;
	const sheets = clamp(Math.round(options.count), 2, 24);
	const climb = mod(sheet.flow * own.climb, 1);
	const [cos, sin] = turnOf(0.625 + options.angle / 360);
	const shadow = sheet.share("shading");
	const amount = Math.min(sheet.share("heightColors"), 1);
	const low = -0.32;

	for (let i = 0; i <= sheets; i++) {
		const share = (i + climb) / sheets;
		const level = low + share * (1.02 - low) + sheet.sea;
		// The lowest comes up out of the ground, with nothing round it yet.
		const up = clamp(share * sheets, 0, 1);
		const color = mixColors(inks.paper, rampOf([inks.paper, ...inks.all], share), amount);
		const { outlines, holes } = sheet.landAbove(level);

		if (shadow > 0) {
			for (const [by, strength] of [
				[9, 0.1],
				[5.5, 0.14],
				[2.5, 0.2],
			]) {
				sheet.area(
					outlines.map((outline) => outline.map(([x, y]): TVec => [x - cos * by, y - sin * by])),
					withAlpha("#050a14", Math.round(strength * shadow * up * 1000) / 1000),
					{ name: "Shadow", holes, isSmooth: true, level: Math.max(level, 0) },
				);
			}
		}

		sheet.area(outlines, color, {
			name: "Sheet",
			holes,
			isSmooth: true,
			level: Math.max(level, 0),
			...(options.hasLines && {
				line: {
					color: options.lineColor ?? mixColors(color, "#ffffff", 0.32 * up),
					width: options.lineWidth,
				},
			}),
		});
	}

	const ink = mixColors(inks.paper, "#000000", 0.35);
	sheet.rivers(inks.paper);
	drawTrees(sheet, ink, 4.4, 13);
	drawGrid(sheet, { color: "#ffffff", width: 0.7 });
	drawRailways(sheet, ink);
	drawRoads(sheet, { casing: ink, fill: "#ffffff", minor: ink, width: 1.8 });
	const towns = sheet.towns();
	sheet.dots(
		towns.map(({ at }) => at),
		"#ffffff",
		5.5,
	);
	nameTowns(sheet, "#ffffff", { halo: ink, gap: 7 });
	drawTops(sheet, "#ffffff", { size: 9, most: 8 });
	const trails = trailsOver(sheet, 3).slice(0, Math.round(3 * sheet.share("overprint")));

	for (const trail of trails) {
		sheet.line(trail, { color: "#ffffff", width: 2.2, dash: 0.01, gap: 2.4, isRound: true });
	}

	drawTravelers(sheet, trails, { kind: "dot", color: "#ffffff", size: 3.4 });
};

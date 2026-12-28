import { contourLines } from "#/doc/patterns/shared/contours";
import { mixColors, withAlpha } from "#/lib/color";
import { lerp, mod, type TVec } from "#/lib/math";

import { alongLine, chainOf, ringOf, spacedAlong } from "../mapLines";
import { type TMapSheet } from "../mapSheet";
import { drawCompassRose } from "../signs/compass";
import { drawTops } from "../signs/heights";
import { drawGrid } from "../signs/mapFrame";
import { drawTravelers } from "../signs/travelers";

import { drawTheRest, out } from "./styleParts";

export const drawSea = (sheet: TMapSheet) => {
	const { inks, width, height } = sheet;
	const shallow = mixColors(inks.water, "#ffffff", inks.isDark ? 0.06 : 0.42);
	sheet.tint(
		[0.18, 0.36, 0.56].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.relief, 0.1 + i * 0.09),
		})),
	);
	sheet.woods(withAlpha(inks.green, 0.6));
	sheet.shade("#4a3a1c", "#ffffff", 0.7);
	sheet.contours(inks.relief, { opacity: 0.8 });
	sheet.rivers(mixColors(inks.water, inks.ink, 0.25));
	sheet.flood(
		[
			shallow,
			mixColors(shallow, inks.water, 0.5),
			inks.water,
			mixColors(inks.water, inks.ink, 0.07),
		],
		{ color: inks.ink, width: 1.5 },
	);
	sheet.contours(mixColors(inks.water, inks.ink, 0.35), { sea: true, opacity: 0.6 });
	drawGrid(sheet, { color: inks.ink, apart: 190, width: 0.6 });
	drawTheRest(sheet, {});

	// By the water at rest, so the rose and the lanes stand still when the tide comes in.
	const low = Math.min(sheet.sea, 0) - 0.03;
	const wet = ([x, y]: TVec) => sheet.land.heightAt(x, y) < low;
	const amount = sheet.share("overprint");
	const rose = sheet
		.strewn(20, 100, 60)
		.filter(
			([x, y]) =>
				[0, 0.25, 0.5, 0.75].every((share) => wet(out([x, y], share, 40))) &&
				Math.abs(x) < width / 2 - 90 &&
				Math.abs(y) < height / 2 - 90,
		);
	rose.slice(0, Math.round(2 * amount)).forEach((at, i) => {
		if (i === 0 || sheet.hasRoom(at, 70)) {
			drawCompassRose(sheet, at, i === 0 ? 66 : 48, inks.accent);
		}
	});
	const isOpen = (a: TVec, b: TVec) =>
		[0.1, 0.3, 0.5, 0.7, 0.9].every((t) => wet([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]));
	const buoys = sheet.strewn(21, 150, 40).filter(wet);
	const lanes: TVec[][] = [];

	for (let left = buoys; left.length > 2 && lanes.length < 4; ) {
		const lane = chainOf(left, 5).filter((at, k, all) => k === 0 || isOpen(all[k - 1], at));
		left = left.filter((at) => !lane.includes(at));

		if (lane.length > 2 && lane.every((at, k) => k === 0 || isOpen(lane[k - 1], at))) {
			lanes.push(lane);
		}
	}

	lanes.slice(0, Math.ceil(lanes.length * amount)).forEach((lane, i) => {
		sheet.line(lane, { color: inks.accent, width: 1.3, dash: 7, gap: 4 });
		const { at, way } = alongLine(lane, 0.3);
		const course = mod(Math.round((Math.atan2(way[0], -way[1]) * 180) / Math.PI), 360);
		sheet.label(at, [`${String(course).padStart(3, "0")}°`], {
			color: inks.accent,
			size: 8,
			halo: inks.water,
			face: "typewriter",
		});
		sheet.keep(lane[0], 5);

		if (i % 2 === 0) {
			sheet.area([ringOf(lane[0], 4.4, 22)], inks.paper, {
				line: { color: inks.accent, width: 1.4 },
			});
		}
	});
	// Where the shore is at rest, so they stand still while the tide goes in and out round them.
	const lights: TVec[] = [];

	for (const { spots } of contourLines(sheet.land.grid, 0.015)) {
		for (const { at } of spacedAlong(spots, 170)) {
			if (lights.length < 12 && sheet.hasRoom(at, 12)) {
				lights.push(at);
			}
		}
	}

	lights.slice(0, Math.ceil(lights.length * sheet.share("symbols"))).forEach((at, i) => {
		sheet.keep(at, 5);
		sheet.pen.lift();
		sheet.area([[at, out(at, 0.33, 15), out(at, 0.39, 15)]], inks.accent, { name: "Light" });
		sheet.dots([at], inks.ink, 4.4);
		sheet.dots([at], inks.accent, 1.8);
		sheet.label(at, [`Fl ${2 + (i % 3)} ${5 + i * 2}s ${12 + i * 3}m`], {
			color: inks.ink,
			size: 7.5,
			gap: 9,
			face: "italic",
			halo: null,
		});
	});
	const depths = sheet.strewn(22, 25, Math.min(Math.round((width * height) / 900), 900));
	const depthStyle = {
		color: mixColors(inks.water, inks.ink, 0.62),
		size: 7.6,
		align: "center",
		face: "italic",
	} as const;
	sheet.ready(depthStyle);

	for (const at of depths.slice(0, Math.round(depths.length * sheet.share("symbols")))) {
		const deep = sheet.sea - sheet.land.heightAt(at[0], at[1]);

		if (deep > 0.012 && sheet.hasRoom(at, 8, 6)) {
			sheet.keep(at, 8, 6);
			sheet.write(String(Math.max(Math.round(deep * 190), 1)), at, depthStyle);
		}
	}

	drawTops(sheet, inks.ink, { sort: "dot", most: 12 });
	drawTravelers(sheet, lanes, {
		kind: "ship",
		color: inks.ink,
		size: 9,
		each: 0.8,
		line: inks.paper,
	});
};

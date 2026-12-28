import { turnOf } from "#/doc/patterns/coral/coralGrowth";
import { contourLines } from "#/doc/patterns/shared/marks";
import { noiseField, rampOf, simplified } from "#/doc/patterns/shared/parts";
import { mixColors, withAlpha } from "#/lib/color";
import { clamp, lerp, mod, type TVec } from "#/lib/math";

import { ringOf, slimLoop, spacedAlong, type TMapSheet } from "../mapSheet";
import {
	drawContourNumbers,
	drawGrid,
	drawRailways,
	drawRoads,
	drawTops,
	drawTravelers,
	topsOn,
} from "../mapSigns";

import { drawTheRest, ERAS, nameTowns, out, trailsOver } from "./styleParts";

export const drawGeology = (sheet: TMapSheet) => {
	const { inks } = sheet;
	const units = [inks.paper, ...inks.all.slice(0, -1)];
	const ink = inks.all[inks.all.length - 1];
	// Beds that lie tilted, so where each shows goes by the height and by how far along it is.
	const random = sheet.random(850);
	const [cos, sin] = turnOf(random());
	const bend = noiseField(sheet.options.seed + 85, 330, 0.3);
	const amount = Math.max(sheet.share("heightColors"), 0.02);
	const beds = Math.round(5 + units.length * 1.6);
	const tilt = (x: number, y: number) => {
		const isPast = x * -sin + y * cos + (bend(x, y) - 0.5) * 60 > 0.06 * sheet.height;

		return (
			sheet.land.heightAt(x, y) * 0.62 +
			((x * cos + y * sin) / sheet.width) * 0.5 +
			(bend(x, y) - 0.5) * 0.55 +
			(isPast && sheet.share("overprint") > 0.2 ? 0.17 : 0)
		);
	};
	const grid = sheet.gridOf(tilt, 5.5);
	// The beds rise through the land by a whole round of their colors a loop.
	const risen = sheet.flow * sheet.own.climb * units.length;
	const [whole, part] = [Math.floor(risen), risen - Math.floor(risen)];
	const bedAt = (high: number) => Math.floor(((high + 0.42) / 1.35) * beds - part) - whole;

	for (let i = -3; i < beds; i++) {
		const level = -0.42 + ((i + part) / beds) * 1.35;
		const color = mixColors(
			inks.paper,
			units[mod(i - whole + 1, units.length)],
			Math.min(amount, 1),
		);
		sheet.fillWhere(grid, level, color, "Bed");
		sheet.line([], { color: ink, width: 0.9 });

		for (const { spots, isClosed } of contourLines(grid, level)) {
			if (spots.length > 5) {
				sheet.line(isClosed ? slimLoop(spots, 0.6) : simplified(spots, 0.6), {
					color: ink,
					width: 0.9,
					isClosed,
					isSmooth: true,
				});
			}
		}
	}

	sheet.woods(withAlpha(inks.paper, 0.3));
	sheet.shade("#1a1020", "#ffffff", 0.75);
	sheet.contours(ink, { opacity: 0.4 });
	sheet.rivers(mixColors("#2f7fc4", ink, 0.15));
	sheet.flood([mixColors(inks.paper, "#6db4e0", 0.6)], { color: ink, width: 1.1 });
	drawGrid(sheet, { color: ink, apart: 160, width: 0.6 });
	drawTheRest(sheet, {});

	// Faults cut across everything, with a tooth on the side that went down.
	for (let i = 0; i < Math.round(2 * sheet.share("overprint")); i++) {
		const off = i === 0 ? 0 : sheet.height * 0.36;
		const fault = Array.from({ length: 60 }, (_, k): TVec => {
			const by = (k / 59 - 0.5) * (sheet.width + sheet.height) * 1.1;
			const at: TVec = [by * cos - off * sin, by * sin + off * cos];
			const wave = (bend(at[0] + i * 400, at[1]) - 0.5) * 60;

			return [at[0] - sin * wave, at[1] + cos * wave];
		});
		sheet.line(fault, {
			color: ink,
			width: i === 0 ? 3.2 : 2,
			isRound: true,
			...(i > 0 && { dash: 6, gap: 3 }),
		});

		for (const { at, way } of spacedAlong(fault, 70)) {
			sheet.line([at, [at[0] - way[1] * 9, at[1] + way[0] * 9]], { color: ink, width: 2 });
		}
	}

	// How the beds lie, and what they are.
	const eraStyle = { color: ink, size: 10, isCentered: true, halo: null };

	if (sheet.own.climb > 0) {
		sheet.ready(eraStyle, ERAS.join(""));
	}

	sheet.strewn(86, 44, 150).forEach((at, i) => {
		if (!sheet.hasRoom(at, 13, 9)) {
			return;
		}

		if (i % 2 === 0) {
			if (i / 150 > sheet.share("names")) {
				return;
			}

			sheet.label(at, [ERAS[mod(bedAt(tilt(...at)), units.length)]], eraStyle);
		} else if (i / 150 < sheet.share("symbols")) {
			const share = Math.round((bend(at[0], at[1]) * 2 + random() * 0.05) * 24) / 24;
			sheet.keep(at, 11, 8);
			sheet.line([out(at, share, 7), out(at, share + 0.5, 7)], { color: ink, width: 1.3 });
			sheet.line([at, out(at, share + 0.25, 4.6)], { color: ink, width: 1.3 });
			sheet.write(String(8 + Math.floor(random() * 70)), out(at, share + 0.25, 11), {
				color: ink,
				size: 6.8,
				align: "center",
				face: "plain",
			});
		}
	});
	drawTops(sheet, ink, { size: 7.5, most: 8 });
	drawTravelers(
		sheet,
		sheet.land.rivers.slice(0, 6).map(({ spots }) => spots),
		{
			kind: "dot",
			color: "#ffffff",
			size: 2.6,
		},
	);
};

export const drawSurvey = (sheet: TMapSheet) => {
	const { inks } = sheet;
	sheet.tint(
		[0.25, 0.5, 0.75].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.relief, 0.05 + i * 0.05),
		})),
	);
	sheet.woods(mixColors(inks.paper, inks.green, 0.7));
	sheet.shade(inks.relief, "#ffffff", 0.9);
	const heavy = sheet.contours(inks.relief);
	sheet.rivers(inks.water);
	sheet.flood([mixColors(inks.paper, inks.water, 0.28)], { color: inks.relief, width: 1.6 });
	drawGrid(sheet, { color: inks.ink, apart: 120, width: 0.7, sort: "crosses" });
	drawTheRest(sheet, {});
	drawContourNumbers(sheet, heavy, inks.relief, inks.paper);
	// Points sighted from one another.
	const points = topsOn(sheet, 12);
	const many = Math.round(points.length * sheet.share("overprint"));
	points.slice(0, many).forEach((at, i) => {
		for (const other of points.slice(0, i)) {
			if ((other[0] - at[0]) ** 2 + (other[1] - at[1]) ** 2 < 90_000) {
				sheet.line([at, other], { color: withAlpha(inks.accent, 0.75), width: 0.9 });
			}
		}
	});
	drawTops(sheet, inks.accent, { sort: "ring", size: 8.5, most: 12 });
	const lines = heavy.filter(({ spots }) => spots.length > 40).map(({ spots }) => spots);
	drawTravelers(sheet, lines.slice(0, 14), {
		kind: "dot",
		color: inks.accent,
		size: 3,
		line: inks.paper,
	});
};

/** The land in tints from low to high, each edge a shadow over the last. */
export const drawRelief = (sheet: TMapSheet) => {
	const { inks, options } = sheet;
	const ramp = [...inks.all];
	const steps = 16;
	const amount = Math.min(sheet.share("heightColors"), 1);
	const floor = Math.max(sheet.sea, 0) + 0.001;
	const colorOf = (share: number) =>
		mixColors(inks.paper, rampOf(ramp, clamp(share, 0, 1) ** 0.85), amount);
	sheet.fillAbove(floor, colorOf(0), { name: "Height" });
	const risen = mod(sheet.flow * sheet.own.climb, 1);

	for (let i = 0; i < steps; i++) {
		const from = floor + ((i + risen) / steps) * (1 - floor) * 0.94;
		sheet.fillAbove(from, colorOf((i + risen) / (steps - 1)), { name: "Height" });
	}

	sheet.woods(withAlpha(mixColors(ramp[0], "#000000", 0.35), 0.45));
	sheet.shade("#0a1420", "#fff6df", 1.05, 11);
	sheet.contours(options.lineColor ?? inks.paper, { opacity: 0.35 });
	sheet.rivers(mixColors(inks.paper, "#ffffff", 0.15));
	const low = mixColors(inks.paper, ramp[0], 0.3);
	sheet.flood([
		low,
		mixColors(low, inks.paper, 0.5),
		inks.paper,
		mixColors(inks.paper, "#000000", 0.18),
	]);
	const ink = mixColors(inks.paper, "#000000", 0.4);
	drawGrid(sheet, { color: "#ffffff", apart: 150, width: 0.6 });
	drawRailways(sheet, ink);
	drawRoads(sheet, { casing: ink, fill: ramp[ramp.length - 1], minor: ink, width: 1.8 });
	const towns = sheet.towns();
	sheet.dots(
		towns.map(({ at }) => at),
		ink,
		6,
	);
	sheet.dots(
		towns.map(({ at }) => at),
		"#ffffff",
		3,
	);
	const cream = mixColors(ramp[ramp.length - 1], "#ffffff", 0.5);
	nameTowns(sheet, cream, { halo: ink, gap: 6 });
	drawTops(sheet, cream, { size: 8.5, most: 14 });
	const trails = trailsOver(sheet, 3).slice(0, Math.round(3 * sheet.share("overprint")));

	for (const trail of trails) {
		sheet.line(trail, { color: cream, width: 2, dash: 4, gap: 3 });
	}

	drawTravelers(
		sheet,
		sheet.land.rivers.slice(0, 10).map(({ spots }) => spots),
		{ kind: "dot", color: cream, size: 2.2 },
	);
};

/** The land as a cloud of points, each as bright as the ground there is lit and high. */
export const drawLaserScan = (sheet: TMapSheet) => {
	const { inks, width, height } = sheet;
	const amount = Math.max(sheet.share("shading"), 0.05);
	const ramp = [inks.paper, ...inks.all];
	const steps = 11;
	const groups: TVec[][] = Array.from({ length: steps }, () => []);
	const apart = Math.max(Math.sqrt((width * height) / 60_000), 2.2);
	const [columns, rows] = [Math.ceil(width / apart), Math.ceil(height / apart)];
	const random = sheet.random(960);
	const sweep = mod(sheet.flow, 1);
	const colored = sheet.share("heightColors");

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const at: TVec = [(c + random() - columns / 2) * apart, (r + random() - rows / 2) * apart];
			const thrown = random();
			const high = sheet.land.heightAt(...at);

			if (high < sheet.sea) {
				if (thrown > 0.16) {
					continue;
				}
			}

			const light = clamp(0.5 + sheet.lightAt(...at) * 0.62 * amount, 0, 1);
			// A bar of light goes over once a loop.
			const past = mod(sweep - (at[0] / width + 0.5), 1);
			const lit =
				sweep === 0 ? 0 : Math.max(1 - past * 9, 0) * Math.min(sweep * 8, (1 - sweep) * 8, 1);
			const value =
				lerp(light * 0.55, light * (0.24 + Math.max(high - sheet.sea, 0) * 1.05), colored) +
				lit * 0.35;
			const step = Math.floor(clamp(value, 0, 0.999) * steps + (thrown - 0.5) * 0.7);

			if (step >= 1) {
				groups[Math.min(step, steps - 1)].push(at);
			}
		}
	}

	groups.forEach((spots, i) => {
		if (i > 0) {
			sheet.dots(spots, rampOf(ramp, i / (steps - 1)), apart * (0.52 + i * 0.055));
		}
	});
	const bright = ramp[ramp.length - 1];
	sheet.woods(withAlpha(inks.green, 0.25));
	const heavy = sheet.contours(inks.all[Math.floor(inks.all.length / 2)], { opacity: 0.7 });
	const water = mixColors(inks.water, "#7fe8ff", 0.45);
	sheet.rivers(water, 0.6);

	for (const { spots, isClosed } of contourLines(sheet.land.grid, sheet.sea)) {
		if (spots.length > 8 && sheet.share("rivers") > 0) {
			sheet.line(isClosed ? slimLoop(spots, 0.5) : simplified(spots, 0.5), {
				color: water,
				width: 1.2,
				isClosed,
				isSmooth: true,
			});
		}
	}

	drawGrid(sheet, { color: bright, apart: 120, width: 0.7, sort: "crosses" });
	drawRailways(sheet, bright);
	drawRoads(sheet, { casing: bright, fill: inks.paper, minor: bright, width: 1.4 });
	sheet.dots(
		sheet.towns().map(({ at }) => at),
		bright,
		5,
	);
	nameTowns(sheet, bright, { gap: 6, sizes: [8, 9.5, 12] });
	// Squares picked out to be looked at closer.
	const tops = topsOn(sheet, 10);
	tops.slice(0, Math.round(10 * sheet.share("overprint"))).forEach((at, i) => {
		const r = 20;

		for (const [x, y] of [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		]) {
			sheet.line(
				[
					[at[0] + x * r, at[1] + y * (r - 8)],
					[at[0] + x * r, at[1] + y * r],
					[at[0] + x * (r - 8), at[1] + y * r],
				],
				{ color: bright, width: 1.4 },
			);
		}

		sheet.keep(at, r);
		sheet.label(
			at,
			[`Z ${sheet.metersAt(at)}.${(i * 37) % 10}`, `P ${String(i + 1).padStart(2, "0")}`],
			{ color: bright, size: 7.5, gap: r + 4, box: inks.paper },
		);
	});
	drawTops(sheet, bright, { sort: "dot", size: 7.5, most: 14 });
	drawTravelers(
		sheet,
		heavy.slice(0, 12).map(({ spots }) => spots),
		{ kind: "dot", color: bright, size: 2.4 },
	);
};

export const drawMoon = (sheet: TMapSheet) => {
	const { inks } = sheet;
	const dark = inks.ink;
	const pale = mixColors(inks.paper, "#ffffff", 0.35);
	const maria = noiseField(sheet.options.seed + 73, 380, 0.35);
	sheet.fillWhere(
		sheet.gridOf((x, y) => maria(x, y), 12),
		0.52,
		withAlpha(inks.water, 0.55 * Math.min(sheet.share("heightColors"), 1)),
		"Mare",
	);
	sheet.tint(
		[0.55, 0.75].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.green, 0.4 + i * 0.4),
		})),
	);
	sheet.shade(dark, "#fffaf0", 1.5, 11);
	sheet.woods(withAlpha(inks.green, 0.4));
	const heavy = sheet.contours(inks.relief, { opacity: 0.6 });
	sheet.rivers(inks.water);
	sheet.flood([mixColors(inks.paper, inks.water, 0.7)], { color: inks.relief, width: 1.2 });
	drawGrid(sheet, { color: inks.relief, apart: 150, width: 0.6 });
	drawTheRest(sheet, {});
	const names = [
		"Halloran",
		"Aldmere",
		"Ilex",
		"Tarn",
		"Vesper",
		"Orrin",
		"Calder",
		"Sable",
		"Wren",
		"Marrow",
		"Fenn",
		"Lowe",
	];
	sheet.strewn(75, 135, 12).forEach((at, i) => {
		sheet.label(at, [names[i].toUpperCase()], {
			color: dark,
			size: 8.5 + (i % 3) * 2,
			spacing: 0.16,
			isCentered: true,
			halo: pale,
			face: "plain",
		});
	});
	const sites = sheet.strewn(76, 190, 8);
	const many = Math.round(8 * sheet.share("overprint"));
	const drives: TVec[][] = [];
	sites.slice(0, many).forEach((at, i) => {
		sheet.pen.lift();
		sheet.line(ringOf(at, 9, 34), { color: inks.accent, width: 2, isClosed: true });

		for (let k = 0; k < 4; k++) {
			sheet.line([out(at, k / 4, 5), out(at, k / 4, 13)], { color: inks.accent, width: 2 });
		}

		sheet.keep(at, 13);
		sheet.label(at, [`SITE ${String.fromCharCode(65 + i)}`], {
			color: inks.accent,
			size: 9,
			gap: 15,
			halo: pale,
			face: "plain",
			isBold: true,
		});
		const to = topsOn(sheet, 8)[i % 8];

		if (to) {
			const drive = simplified(sheet.places().wayTo(at, to, 20), 0.8).slice(1);

			if (drive.length > 2) {
				drives.push(drive);
				sheet.line(drive, { color: inks.accent, width: 1.8, dash: 4, gap: 2.6 });
			}
		}
	});
	drawTops(sheet, dark, { size: 7.5, most: 10 });
	drawContourNumbers(sheet, heavy, dark, pale);
	drawTravelers(sheet, drives, {
		kind: "dot",
		color: inks.accent,
		size: 4,
		each: 1,
		line: "#ffffff",
	});
};

import { mixColors, withAlpha } from "#/lib/color";
import { clamp, type TVec } from "#/lib/math";

import { turnOf } from "./patternCoralGrowth";
import { mapNames } from "./patternMapPlaces";
import { alongLine, blobOf, ringOf, rounder, spacedAlong, type TMapSheet } from "./patternMapSheet";
import { drawGrid, drawRailways, drawRoads, drawTops, drawTravelers } from "./patternMapSigns";

/**
 * A chart to fly by: the busiest map there is. Airspace stacked in shelves with its floor and top
 * written in every one, radio beacons with a compass each and the ways between them, airfields
 * with their data, masts, warnings, and the highest thing in every square of the grid.
 */

/** Charts to fly by are in feet. */
const feetAt = (sheet: TMapSheet, at: TVec) => Math.round(sheet.metersAt(at) * 3.28);

const MORSE: Record<string, string> = {
	A: "•-",
	B: "-•••",
	E: "•",
	F: "••-•",
	H: "••••",
	K: "-•-",
	L: "•-••",
	M: "--",
	O: "---",
	R: "•-•",
	T: "-",
	V: "•••-",
};
const CALLED = [
	"OLD MILL",
	"DAM",
	"QUARRY",
	"TWO BRIDGES",
	"STADIUM",
	"RAIL YARD",
	"NARROWS",
	"WATER TANK",
	"LIGHTHOUSE",
	"RACE TRACK",
];
const WARNED = [
	["CAUTION", "GLIDERS ON THE RIDGE", "BELOW 7000"],
	["UNMARKED CABLES", "ACROSS THE VALLEY"],
	["LOW FLYING JETS", "WEEKDAYS 0700-2200"],
	["BIRDS IN SPRING", "KEEP 2000 ABOVE"],
	["LASER TESTS", "SEE NOTES"],
	["WEATHER RADIO", "ON 121.2"],
];

const north = (share: number): TVec => {
	const [cos, sin] = turnOf(share);

	return [sin, -cos];
};
const out = ([x, y]: TVec, share: number, by: number): TVec => {
	const [dx, dy] = north(share);

	return [x + dx * by, y + dy * by];
};
export const drawFlight = (sheet: TMapSheet) => {
	const { inks, width, height } = sheet;
	const { ink, accent, water: blue, relief, paper } = inks;
	const amount = sheet.share("overprint");
	const signs = sheet.share("symbols");
	const lake = mixColors(paper, blue, 0.34);
	const cream = mixColors(paper, inks.isDark ? "#000000" : "#ffffff", 0.45);
	const warm = mixColors(relief, inks.field, 0.35);

	sheet.tint(
		[0.1, 0.17, 0.26, 0.37, 0.5, 0.64, 0.8].map((from, i) => ({
			from,
			color: mixColors(paper, i < 3 ? mixColors(inks.field, paper, 0.25) : warm, 0.2 + i * 0.1),
		})),
	);
	sheet.shade("#3a2a1a", "#ffffff", 0.8);
	sheet.contours(relief, { opacity: 0.6 });
	sheet.woods(withAlpha(inks.green, 0.35));
	sheet.rivers(mixColors(paper, blue, 0.6));
	sheet.flood([lake, mixColors(paper, blue, 0.44)], { color: blue, width: 1 });
	drawRailways(sheet, ink, { width: 1.1 });
	drawRoads(sheet, { casing: "#7d3b35", fill: cream, minor: "#7d3b35", width: 1.7 });

	// Towns are the shape they have from above.
	const towns = sheet.towns();
	const seen: TVec[][] = [];
	towns.forEach(({ at, rank }, i) => {
		const random = sheet.random(300 + i);
		seen.push(blobOf(at, [4, 9, 17][rank], random, { unevenness: 0.4 }));
		sheet.keep(at, [4, 8, 14][rank]);
	});
	sheet.area(seen, inks.field, { name: "Towns", line: { color: ink, width: 0.9 } });

	const grid = drawGrid(sheet, { color: ink, apart: 210, width: 0.7, sort: "ticks" });

	// Places for the large things, over the whole sheet whatever its shape.
	const spots = sheet.strewn(1, Math.min(230, Math.sqrt((width * height) / 9)), 60);
	const near = spots.filter(
		([x, y]) => Math.abs(x) < width / 2 - 50 && Math.abs(y) < height / 2 - 50,
	);
	const fields = near.slice(0, Math.max(Math.round(near.length * 0.34), 2));
	const beacons = near.slice(
		fields.length,
		fields.length + Math.max(Math.round(near.length * 0.36), 2),
	);
	const zones = near.slice(fields.length + beacons.length);
	const names = mapNames(sheet.options.seed + 500, 100);

	// Soft edges: where controlled air starts lower.
	const isPrinted = (i: number, count: number) => i < Math.ceil(count * amount);
	fields.forEach((at, i) => {
		if (isPrinted(i, fields.length)) {
			const outline = rounder(
				blobOf(at, 140, sheet.random(330 + i), { squash: 0.74, unevenness: 0.24 }),
				true,
				1,
			);

			for (const line of [13, 8, 4]) {
				sheet.line(outline, { color: withAlpha(accent, 0.13), width: line, isClosed: true });
			}
		}
	});

	// Areas to keep out of, combed along their edge.
	zones.forEach((at, i) => {
		const random = sheet.random(360 + i);
		const color = i % 2 === 0 ? blue : accent;
		const corners = Array.from({ length: 5 + (i % 2) }, (_, k): TVec => {
			const [cos, sin] = turnOf(k / (5 + (i % 2)) + 0.05);
			const reach = 52 + random() * 34;

			return [at[0] + cos * reach * 1.15, at[1] + sin * reach * 0.86];
		});

		if (!isPrinted(i, zones.length)) {
			return;
		}

		sheet.line(corners, { color, width: 1.8, isClosed: true });

		for (const { at: on, way } of spacedAlong([...corners, corners[0]], 4)) {
			sheet.line([on, [on[0] - way[1] * 7.5, on[1] + way[0] * 7.5]], { color, width: 1 });
		}

		const name =
			i % 2 === 0
				? [`R-${200 + Math.floor(random() * 500)}`, "SFC TO 18 000"]
				: [`${names[i + 60].slice(0, 4).toUpperCase()} ${1 + (i % 3)} MOA`, "8000 TO 12 500"];
		sheet.label(at, name, { color, size: 9, face: "plain", isCentered: true, halo: cream });
	});

	// The ways between beacons, each with its name in a box.
	const ways: [TVec, TVec][] = [];
	beacons.forEach((at, i) => {
		const others = beacons
			.map((other, k) => ({ other, k, long: (other[0] - at[0]) ** 2 + (other[1] - at[1]) ** 2 }))
			.filter(({ k }) => k > i)
			.sort((a, b) => a.long - b.long);

		for (const { other } of others.slice(0, 2)) {
			ways.push([at, other]);
		}
	});
	[0.08, 0.41, 0.63, 0.87].forEach((share, i) => {
		const from = beacons[i % beacons.length];

		if (from) {
			ways.push([from, out([0, 0], share, Math.max(width, height))]);
		}
	});
	ways.forEach(([a, b], i) => {
		if (!isPrinted(i, ways.length)) {
			return;
		}

		sheet.line([a, b], { color: withAlpha(blue, 0.24), width: 5 });
		sheet.line([a, b], { color: blue, width: 0.9 });

		for (const share of [0.5, 0.36, 0.64]) {
			const { at } = alongLine([a, b], share);

			if (sheet.hasRoom(at, 20, 9)) {
				sheet.label(at, [`V ${5 + ((i * 47) % 290)}`], {
					color: blue,
					size: 8.5,
					box: cream,
					isCentered: true,
					face: "plain",
				});
				break;
			}
		}
	});

	// Airspace in shelves round the large fields, each part with its floor and its top.
	const shelf = (at: TVec, top: string, floor: string, color: string) => {
		if (!sheet.hasRoom(at, 11, 13)) {
			return;
		}

		sheet.keep(at, 11, 13);
		const set = { color, size: 10.5, align: "center", face: "plain", halo: cream } as const;
		sheet.write(top, [at[0], at[1] - 7], set);
		sheet.write(floor, [at[0], at[1] + 7], set);
		sheet.line(
			[
				[at[0] - 9, at[1]],
				[at[0] + 9, at[1]],
			],
			{ color, width: 1.3 },
		);
	};
	fields.forEach((at, i) => {
		const isLarge = i === 0;
		const color = i % 3 === 1 ? accent : blue;

		if (!isPrinted(i, fields.length)) {
			return;
		}

		sheet.keep(at, 17);

		if (!isLarge && i % 3 === 2) {
			sheet.line(ringOf(at, 40, 60), { color, width: 1.6, isClosed: true, dash: 4, gap: 2.4 });
			sheet.label(out(at, 0.62, 27), ["32"], { color, size: 9, isCentered: true, box: cream });

			return;
		}

		const rings = isLarge ? [42, 88, 138] : [40, 84];

		for (const ring of rings) {
			sheet.line(ringOf(at, ring, 90), { color, width: 2, isClosed: true });
		}

		const cuts = isLarge ? [0.05, 0.31, 0.55, 0.8] : [0.12, 0.6];
		cuts.forEach((cut, k) => {
			const from = isLarge && k % 2 === 0 ? 1 : 0;
			sheet.line([out(at, cut, rings[from]), out(at, cut, rings[rings.length - 1])], {
				color,
				width: 2,
			});
		});
		const top = isLarge ? "100" : "53";
		shelf(out(at, 0.68, 27), top, "SFC", color);
		rings.slice(1).forEach((ring, k) => {
			const middle = (ring + rings[k]) / 2;
			cuts.forEach((cut, c) => {
				const next = cuts[(c + 1) % cuts.length] + (c === cuts.length - 1 ? 1 : 0);
				shelf(out(at, (cut + next) / 2, middle), top, String(15 + k * 20 + c * 5), color);
			});
		});
	});

	// Beacons, each in a ring of degrees a little off north.
	beacons.forEach((at, i) => {
		if (!isPrinted(i, beacons.length)) {
			return;
		}

		const radius = 50;
		sheet.line(ringOf(at, radius, 72), { color: blue, width: 1.1, isClosed: true });

		for (let k = 0; k < 72; k++) {
			const long = k % 6 === 0 ? 9 : k % 2 === 0 ? 6 : 3.5;
			const share = k / 72 - 0.017;
			sheet.line([out(at, share, radius), out(at, share, radius - long)], {
				color: blue,
				width: 0.8,
			});
		}

		for (let k = 0; k < 12; k++) {
			sheet.write(String(k * 3), out(at, k / 12 - 0.017, radius - 15), {
				color: blue,
				size: 7,
				align: "center",
				face: "plain",
				halo: cream,
			});
		}

		sheet.line([at, out(at, -0.017, radius + 10)], { color: blue, width: 1 });
		sheet.pen.lift();
		const hexagon = Array.from({ length: 6 }, (_, k): TVec => out(at, k / 6 + 1 / 12, 7));
		sheet.area([hexagon], cream, { line: { color: blue, width: 1.5 } });
		sheet.dots([at], blue, 3);
		sheet.keep(at, 9);
		const name = names[i + 30].toUpperCase();
		const id =
			[...name]
				.filter((one) => !"AEIOU".includes(one))
				.slice(0, 3)
				.join("") || "MRK";
		const random = sheet.random(390 + i);
		sheet.label(
			at,
			[
				name,
				`${108 + Math.floor(random() * 9)}.${Math.floor(random() * 10)} CH ${20 + Math.floor(random() * 99)} ${id}`,
				[...id].map((one) => MORSE[one] ?? "-•").join(" "),
			],
			{ color: blue, size: 7.8, box: cream, gap: radius + 7 },
		);
	});

	// Airfields, with what's needed to call and to land there.
	const strips: { at: TVec; color: string; isLarge: boolean; name: string }[] = fields.map(
		(at, i) => ({ at, color: i % 3 === 1 ? accent : blue, isLarge: i % 3 !== 2, name: names[i] }),
	);
	const small = sheet.strewn(2, 62, Math.round((width * height) / 15_000));
	small.forEach((at, i) => {
		if (sheet.isDry(at) && sheet.hasRoom(at, 10)) {
			strips.push({ at, color: i % 4 === 0 ? blue : accent, isLarge: false, name: names[i % 100] });
		}
	});
	strips.forEach(({ at, color, isLarge, name }, i) => {
		const random = sheet.random(420 + i);
		const [first, second, call, long] = [random(), random(), random(), random()];

		if (i >= Math.ceil(strips.length * signs)) {
			return;
		}

		const radius = isLarge ? 11 : 6.2;
		sheet.pen.lift();

		if (isLarge) {
			sheet.area([ringOf(at, 14, 40)], cream, { line: { color, width: 1.4 } });
		} else {
			for (let k = 0; k < 4 && call < 0.6; k++) {
				sheet.line([out(at, k / 4, 5), out(at, k / 4, 9.4)], { color, width: 2.3 });
			}

			sheet.area([ringOf(at, radius, 26)], color);
		}

		const runs = isLarge ? [first, first + 0.13 + second * 0.2] : [first];

		for (const run of runs) {
			sheet.line([out(at, run, radius), out(at, run + 0.5, radius)], {
				color: isLarge ? color : cream,
				width: isLarge ? 4.4 : 1.8,
			});
		}

		if (!isLarge && long < 0.3) {
			sheet.label([at[0] + 0.01, at[1] - 13], ["★"], {
				color,
				size: 10,
				isCentered: true,
				halo: null,
				face: "typewriter",
			});
		}

		sheet.keep(at, radius + 2);
		const mhz = (118 + Math.floor(call * 18) + Math.floor(first * 10) / 10).toFixed(1);
		const up = feetAt(sheet, at);
		sheet.label(
			at,
			isLarge
				? [
						name.toUpperCase(),
						`CT ${mhz} ★ ATIS ${(121 + second * 9).toFixed(1)}`,
						`${up} L ${40 + Math.floor(long * 70)} 122.95`,
					]
				: [name, `${up} ${second < 0.6 ? "L" : "-"} ${18 + Math.floor(long * 50)} ${mhz}`],
			{ color, size: isLarge ? 8.6 : 7.4, gap: isLarge ? 44 : 11, halo: cream, face: "plain" },
		);
	});

	// Masts, with how high they stand and how high that is over the ground.
	const masts = sheet.strewn(3, 34, Math.round((width * height) / 9000));
	masts.slice(0, Math.ceil(masts.length * signs)).forEach((at, i) => {
		const random = sheet.random(480 + i);
		const [tall, high, lit] = [random() < 0.28, random(), random() < 0.35];

		if (!sheet.isDry(at) || !sheet.hasRoom([at[0], at[1] - 5], 6, 9)) {
			return;
		}

		sheet.keep([at[0], at[1] - 5], 6, 9);
		const up = tall ? 15 : 9;
		sheet.line(
			[
				[at[0] - 4, at[1]],
				[at[0], at[1] - up],
				[at[0] + 4, at[1]],
			],
			{ color: blue, width: 1.3 },
		);
		sheet.dots([at], blue, 2.2);

		if (lit) {
			for (const way of [-0.12, 0, 0.12]) {
				const top: TVec = [at[0], at[1] - up - 1];
				sheet.line([out(top, way, 1.5), out(top, way, 5)], { color: blue, width: 0.9 });
			}
		}

		const rises = Math.floor(tall ? 340 + high * 200 : 70 + high * 160);
		sheet.label(at, [String(feetAt(sheet, at) + rises), `(${rises})`], {
			color: blue,
			size: 7,
			face: "plain",
			halo: cream,
		});
	});

	// Flags where pilots call from, and warnings wherever there's room.
	sheet
		.strewn(4, 170, 10)
		.slice(0, Math.ceil(10 * signs))
		.forEach((at, i) => {
			if (!sheet.hasRoom([at[0] + 4, at[1] - 6], 8, 9)) {
				return;
			}

			sheet.keep([at[0] + 4, at[1] - 6], 8, 9);
			sheet.line([at, [at[0], at[1] - 13]], { color: accent, width: 1.2 });
			sheet.area(
				[
					[
						[at[0], at[1] - 13],
						[at[0] + 10, at[1] - 9.5],
						[at[0], at[1] - 6],
					],
				],
				accent,
			);
			sheet.label(at, [CALLED[i % CALLED.length]], {
				color: accent,
				size: 7.5,
				face: "plain",
				halo: cream,
			});
		});
	sheet.strewn(5, 210, 12).forEach((at, i) => {
		if (i < 12 * amount) {
			const color = [accent, ink, blue][i % 3];
			sheet.label(at, WARNED[i % WARNED.length], { color, size: 7.6, box: cream, gap: 3 });
		}
	});
	drawTops(sheet, ink, {
		sort: "dot",
		size: 8,
		most: 26,
		heightAt: (at) => feetAt(sheet, at),
	});

	for (const { at, name, rank } of towns) {
		sheet.label(at, [rank > 0 ? name.toUpperCase() : name], {
			color: ink,
			size: [8, 9.5, 12][rank],
			gap: [6, 11, 18][rank],
			face: "plain",
			halo: cream,
		});
	}

	// The highest thing in each square, in hundreds of feet, large enough to read at a glance.
	const { xs, ys, step } = grid;

	if (step > 90 && sheet.share("grid") > 0) {
		for (const x of [xs[0] - step, ...xs]) {
			for (const y of [ys[0] - step, ...ys]) {
				let most = 0;

				for (let k = 0; k < 64; k++) {
					const spot: TVec = [
						x + ((k % 8) + 0.5) * (step / 8),
						y + (Math.floor(k / 8) + 0.5) * (step / 8),
					];

					if (Math.abs(spot[0]) < width / 2 && Math.abs(spot[1]) < height / 2) {
						most = Math.max(most, feetAt(sheet, spot));
					}
				}

				const at: TVec = [x + step / 2, y + step / 2];

				if (Math.abs(at[0]) > width / 2 - 34 || Math.abs(at[1]) > height / 2 - 30 || most === 0) {
					continue;
				}

				const feet = Math.ceil((most + 700) / 100);
				const color = withAlpha(blue, clamp(sheet.share("names"), 0, 1) * 0.55);
				sheet.write(String(Math.floor(feet / 10)), [at[0] - 6, at[1]], {
					color,
					size: 36,
					align: "center",
					face: "plain",
				});
				sheet.write(String(feet % 10), [at[0] + 24, at[1] - 9], {
					color,
					size: 21,
					align: "center",
					face: "plain",
				});
			}
		}
	}

	drawTravelers(sheet, ways, { kind: "plane", color: ink, size: 15, each: 0.5, line: cream });
};

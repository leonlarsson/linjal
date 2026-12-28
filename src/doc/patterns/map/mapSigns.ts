import { mixColors, withAlpha } from "#/lib/color";
import { clamp, mod, type TVec } from "#/lib/math";

import { turnOf } from "../coral/coralGrowth";

import { alongLine, blobOf, isDarkColor, ringOf, spacedAlong, type TMapSheet } from "./mapSheet";

/** The signs maps share: grids, borders, compasses, towns, railways, and what goes by. */

export const north = (share: number): TVec => {
	const [cos, sin] = turnOf(share);

	return [sin, -cos];
};
export const out = ([x, y]: TVec, share: number, by: number): TVec => {
	const [dx, dy] = north(share);

	return [x + dx * by, y + dy * by];
};

/** A grid over the whole map: lines, lines with ticks, or crosses where they'd meet. */
export const drawGrid = (
	sheet: TMapSheet,
	{
		color,
		apart = 110,
		width = 0.7,
		sort = "lines",
		hasNumbers = false,
	}: {
		color: string;
		apart?: number;
		width?: number;
		sort?: "lines" | "ticks" | "crosses";
		hasNumbers?: boolean;
	},
) => {
	const amount = sheet.share("grid");
	const [halfX, halfY] = [sheet.width / 2, sheet.height / 2];
	const step = Math.max(apart * sheet.own.gridSpacing, 24);
	const [columns, rows] = [Math.floor(halfX / step + 0.5), Math.floor(halfY / step + 0.5)];
	const xs = Array.from({ length: columns * 2 }, (_, i) => (i - columns + 0.5) * step);
	const ys = Array.from({ length: rows * 2 }, (_, i) => (i - rows + 0.5) * step);

	if (amount <= 0) {
		return { xs, ys, step };
	}

	const ink = withAlpha(color, clamp(amount, 0.12, 1));
	// Over land that's lifted off the paper, a grid follows it.
	const piece = sheet.own.lift > 0 ? 14 : step;
	const run = (from: TVec, to: TVec) => {
		const long = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]);
		const pieces = sheet.own.lift > 0 ? Math.ceil(long / piece) : 1;
		sheet.line(
			Array.from(
				{ length: pieces + 1 },
				(_, i): TVec => [
					from[0] + ((to[0] - from[0]) * i) / pieces,
					from[1] + ((to[1] - from[1]) * i) / pieces,
				],
			),
			{ color: ink, width },
		);
	};

	if (sort === "crosses") {
		for (const x of xs) {
			for (const y of ys) {
				run([x - 5, y], [x + 5, y]);
				run([x, y - 5], [x, y + 5]);
			}
		}
	} else {
		for (const x of xs) {
			run([x, -halfY], [x, halfY]);
		}

		for (const y of ys) {
			run([-halfX, y], [halfX, y]);
		}

		if (sort === "ticks") {
			for (const x of xs) {
				for (let i = 0; i * (step / 30) < sheet.height; i++) {
					const [y, by] = [(ys[0] ?? 0) - step + i * (step / 30), i % 5 === 0 ? 4 : 2];
					run([x - by, y], [x + by, y]);
				}
			}

			for (const y of ys) {
				for (let i = 0; i * (step / 30) < sheet.width + step; i++) {
					const [x, by] = [(xs[0] ?? 0) - step + i * (step / 30), i % 5 === 0 ? 4 : 2];
					run([x, y - by], [x, y + by]);
				}
			}
		}
	}

	if (hasNumbers) {
		const first = 12 + Math.floor(sheet.random(40)() * 50);
		const inset = sheet.own.hasFrame ? 48 : 12;
		xs.forEach((x, i) => {
			sheet.write(String(first + i), [x + 4, -halfY + inset], { color, size: 11, isBold: true });
		});
		ys.forEach((y, i) => {
			sheet.write(String(first + 30 + rows * 2 - i), [-halfX + inset - 6, y - 7], {
				color,
				size: 11,
				isBold: true,
			});
		});
	}

	return { xs, ys, step };
};

/** A border with degrees along it, a plate with the map's name, and a scale. */
export const drawFrame = (sheet: TMapSheet, paper: string, ink: string) => {
	const [halfX, halfY] = [sheet.width / 2, sheet.height / 2];
	const [wide, inner] = [34, 28];
	const { put, unit, pen } = sheet;
	// It lies flat on the paper, over land that's lifted off it.
	const flat = ([x, y]: TVec): TVec => put([x, y], 0);
	const rect = (x0: number, y0: number, x1: number, y1: number): TVec[] =>
		[
			[x0, y0],
			[x1, y0],
			[x1, y1],
			[x0, y1],
		].map(([x, y]) => flat([x, y]));
	const [X, Y] = [halfX - wide, halfY - wide];
	pen.area(
		[rect(-halfX - 2, -halfY - 2, halfX + 2, halfY + 2), rect(-X, -Y, X, Y)],
		paper,
		"Border",
		new Set([1]),
	);
	const line = (outline: TVec[], width: number) => {
		pen.line(outline, { color: ink, width: width * unit, isClosed: true });
	};
	line(rect(-X, -Y, X, Y), 1.2);
	line(rect(-X - 7, -Y - 7, X + 7, Y + 7), 0.8);
	line(rect(-X - inner + 8, -Y - inner + 8, X + inner - 8, Y + inner - 8), 1.8);
	// Every other degree is inked.
	const each = 46;
	const bars: TVec[][] = [];
	const across = Math.floor((X * 2) / each);
	const down = Math.floor((Y * 2) / each);

	for (let i = 0; i < across; i += 2) {
		const [a, b] = [-X + (i * X * 2) / across, -X + ((i + 1) * X * 2) / across];
		bars.push(rect(a, -Y - 6, b, -Y - 1.4), rect(a, Y + 1.4, b, Y + 6));
	}

	for (let i = 1; i < down; i += 2) {
		const [a, b] = [-Y + (i * Y * 2) / down, -Y + ((i + 1) * Y * 2) / down];
		bars.push(rect(-X - 6, a, -X - 1.4, b), rect(X + 1.4, a, X + 6, b));
	}

	pen.area(bars, ink, "Degrees");
	const [lat, lon] = [
		40 + Math.floor(sheet.random(41)() * 25),
		Math.floor(sheet.random(42)() * 30),
	];
	const size = 8.5;
	const minutes = (i: number) => `${String((i * 10) % 60).padStart(2, "0")}'`;

	for (let i = 2; i < across; i += 4) {
		const x = -X + (i * X * 2) / across;

		for (const y of [-Y - 14, Y + 14]) {
			pen.text(`${lon + Math.floor(i / 6)}°${minutes(i)}E`, flat([x, y]), {
				color: ink,
				size: size * unit,
				align: "center",
			});
		}
	}

	for (let i = 2; i < down; i += 4) {
		const y = Y - (i * Y * 2) / down;

		for (const x of [-X - 14, X + 14]) {
			pen.text(`${lat + Math.floor(i / 6)}°${minutes(i)}N`, flat([x, y]), {
				color: ink,
				size: size * unit,
				align: "center",
				turn: x < 0 ? -90 : 90,
			});
		}
	}

	// The plate, in the corner where the least is lost under it.
	const name = `${sheet.places().towns[0]?.name ?? "Eldmark"}`;
	const [w, h] = [210, 74];
	const [x0, y0] = [-X, Y - h];
	pen.area([rect(x0, y0, x0 + w, Y)], paper, "Plate", null, {
		line: { color: ink, width: 1.2 * unit },
	});
	const face = sheet.own.lettering === "auto" ? "serif" : sheet.own.lettering;
	pen.text(name, flat([x0 + 12, y0 + 19]), {
		color: ink,
		size: 21 * unit,
		...(face !== "typewriter" && { face }),
	});
	pen.text(`SHEET ${4 + (sheet.options.seed % 90)}   1:25 000`, flat([x0 + 12, y0 + 40]), {
		color: ink,
		size: 8.5 * unit,
	});
	const scale = Array.from({ length: 4 }, (_, i) =>
		rect(x0 + 12 + i * 44, y0 + 52, x0 + 34 + i * 44, y0 + 56),
	);
	pen.area(scale, ink, "Scale");
	pen.line(rect(x0 + 12, y0 + 52, x0 + 188, y0 + 56), {
		color: ink,
		width: 0.8 * unit,
		isClosed: true,
	});
	[0, 1, 2].forEach((km) => {
		pen.text(km === 2 ? "2 km" : String(km), flat([x0 + 12 + km * 88, y0 + 65]), {
			color: ink,
			size: 7.5 * unit,
			align: km === 0 ? "left" : km === 2 ? "right" : "center",
		});
	});
};

/** A star of eight points in two halves, light and dark, with a ring round it. */
export const drawCompassStar = (
	sheet: TMapSheet,
	at: TVec,
	radius: number,
	{ ink, paper, accent }: { ink: string; paper: string; accent: string },
) => {
	const halves: [TVec[][], TVec[][]] = [[], []];

	for (const [first, long] of [
		[1 / 8, 0.62],
		[0, 1],
	]) {
		const groups: [TVec[][], TVec[][]] = [[], []];

		for (let i = 0; i < 4; i++) {
			const share = first + i / 4;
			const tip = out(at, share, radius * long);
			groups[0].push([at, tip, out(at, share + 1 / 8, radius * 0.2)]);
			groups[1].push([at, tip, out(at, share - 1 / 8, radius * 0.2)]);
		}

		halves[0].push(...groups[0]);
		halves[1].push(...groups[1]);
		sheet.area(groups[0], paper, { name: "Compass", line: { color: ink, width: 0.8 } });
		sheet.area(groups[1], first === 0 ? accent : ink, {
			name: "Compass",
			line: { color: ink, width: 0.8 },
		});
	}

	for (const [by, width] of [
		[0.74, 1],
		[0.8, 0.6],
	]) {
		sheet.line(ringOf(at, radius * by, 64), { color: ink, width, isClosed: true });
	}

	["N", "E", "S", "W"].forEach((letter, i) => {
		sheet.write(letter, out(at, i / 4, radius * 1.18), {
			color: ink,
			size: radius * 0.24,
			align: "center",
			face: "serif",
		});
	});
	sheet.keep(at, radius * 1.3);
};

/** Two rings of degrees, the inner a few degrees off, as on a sea chart. */
export const drawCompassRose = (sheet: TMapSheet, at: TVec, radius: number, color: string) => {
	for (const [by, off] of [
		[1, 0],
		[0.66, 0.012],
	]) {
		const own = radius * by;
		sheet.line(ringOf(at, own, 72), { color, width: 0.8, isClosed: true });

		for (let i = 0; i < 72; i++) {
			const long = i % 6 === 0 ? 0.13 : i % 2 === 0 ? 0.08 : 0.045;
			sheet.line([out(at, i / 72 + off, own), out(at, i / 72 + off, own - radius * long)], {
				color,
				width: 0.7,
			});
		}

		for (let i = 0; i < 12; i++) {
			sheet.write(
				by === 1 ? String(i * 30).padStart(3, "0") : String(i * 3).padStart(2, "0"),
				out(at, i / 12 + off, own - radius * 0.19),
				{ color, size: radius * 0.085, align: "center" },
			);
		}
	}

	sheet.line([out(at, 0, radius * 1.16), out(at, 0.5, radius * 0.4)], { color, width: 0.9 });
	sheet.area(
		[[out(at, 0, radius * 1.2), out(at, 0.014, radius * 1.05), out(at, -0.014, radius * 1.05)]],
		color,
	);
	sheet.keep(at, radius * 1.1);
};

/** Houses in a cluster along a town's streets. */
export const drawHouses = (sheet: TMapSheet, color: string, largest = 26) => {
	const all: TVec[][] = [];
	sheet.towns().forEach(({ at, rank }, i) => {
		const random = sheet.random(100 + i);
		const [cos, sin] = turnOf(random());
		const reach = largest * [0.62, 0.85, 1.15][rank];
		const many = [13, 26, 48][rank];

		for (let k = 0; k < many; k++) {
			const [along, off, long, wide, side] = [random(), random(), random(), random(), random()];
			const isCross = side < 0.35;
			const [u, v] = [
				(along - 0.5) * 2 * reach * (isCross ? 0.5 : 1),
				(off < 0.5 ? -1 : 1) * (3.4 + Math.floor(off * 3.9) * 2.6),
			];
			const [x, y] = isCross ? [v, u] : [u, v];
			const spot: TVec = [at[0] + x * cos - y * sin, at[1] + x * sin + y * cos];

			if (!sheet.isDry(spot)) {
				continue;
			}

			const [w, h] = [1.5 + long * 2.4, 1.3 + wide * 1.3];
			// Each by itself, so the town's name can stand close without lying on any.
			sheet.keep(spot, w * 0.8);
			all.push(
				sheet.placed(
					[
						[-w, -h],
						[w, -h],
						[w, h],
						[-w, h],
					],
					spot,
					1,
					isCross ? [-sin, cos] : [cos, sin],
				),
			);
		}

		sheet.keep(at, reach * 0.55);
	});
	sheet.area(all, color, { name: "Houses" });
};

/** A railway: a line crossed by its sleepers, or in black and white. */
export const drawRailways = (
	sheet: TMapSheet,
	color: string,
	{ light, width = 1.4 }: { light?: string; width?: number } = {},
) => {
	for (const line of sheet.railways()) {
		sheet.line(line, { color, width: light ? width * 2 : width });

		if (light) {
			sheet.line(line, { color: light, width: width * 1.1, dash: 5, gap: 5 });
		} else {
			for (const { at, way } of spacedAlong(line, 8)) {
				sheet.line(
					[
						[at[0] - way[1] * 3, at[1] + way[0] * 3],
						[at[0] + way[1] * 3, at[1] - way[0] * 3],
					],
					{ color, width: 1 },
				);
			}
		}
	}
};

/** Roads: main ones cased in a darker color, and the rest as plain or dashed lines. */
export const drawRoads = (
	sheet: TMapSheet,
	{
		casing,
		fill,
		minor = casing,
		width = 3.4,
		isMinorDashed = false,
		minorFill,
	}: {
		casing: string;
		fill: string;
		minor?: string;
		width?: number;
		isMinorDashed?: boolean;
		minorFill?: string;
	},
) => {
	const all = sheet.roads();

	for (const { spots, isMain } of all) {
		if (isMain) {
			sheet.line(spots, { color: casing, width: width + 1.6, isRound: true });
		} else if (minorFill) {
			sheet.line(spots, { color: minor, width: width * 0.62 + 1.2, isRound: true });
		} else {
			sheet.line(spots, {
				color: minor,
				width: Math.max(width * 0.36, 0.9),
				...(isMinorDashed && { dash: 4, gap: 2.6 }),
			});
		}
	}

	sheet.pen.lift();

	for (const { spots, isMain } of all) {
		if (isMain) {
			sheet.line(spots, { color: fill, width, isRound: true });
		} else if (minorFill) {
			sheet.line(spots, { color: minorFill, width: width * 0.62, isRound: true });
		}
	}

	return all;
};

/** Tops worth a mark, the highest first, no two close together. */
export const topsOn = (sheet: TMapSheet, most: number) => {
	const left: TVec[] = [];

	for (const { at, height } of sheet.land.tops) {
		if (left.length >= most) {
			break;
		}

		if (
			height > sheet.sea + 0.03 &&
			left.every(([x, y]) => (x - at[0]) ** 2 + (y - at[1]) ** 2 > 3600)
		) {
			left.push(at);
		}
	}

	return left;
};

/** Tops with their heights, each under a small triangle or a dot. */
export const drawTops = (
	sheet: TMapSheet,
	color: string,
	{
		sort = "triangle",
		size = 8.5,
		most = 40,
		heightAt = sheet.metersAt,
	}: {
		sort?: "triangle" | "dot" | "ring";
		size?: number;
		most?: number;
		heightAt?: (at: TVec) => number;
	} = {},
) => {
	const signs: TVec[][] = [];
	const amount = sheet.share("symbols");

	if (sort === "dot") {
		sheet.dots([], color, 3.4);
	}

	if (amount > 0 && sheet.share("names") > 0) {
		sheet.ready({ color, size, face: "plain", halo: sheet.inks.paper });
	}

	const tops = topsOn(sheet, most);

	for (const at of tops.slice(0, Math.ceil(tops.length * amount))) {
		if (!sheet.hasRoom(at, 5)) {
			continue;
		}

		sheet.keep(at, 5);

		if (sort === "dot") {
			sheet.dots([at], color, 3.4);
		} else {
			signs.push(
				sheet.placed(
					[
						[0, -4.6],
						[4.4, 3.2],
						[-4.4, 3.2],
					],
					at,
					1,
				),
			);
		}

		sheet.label(at, [String(heightAt(at))], { color, size, face: "plain", gap: 7 });
	}

	if (sort === "triangle") {
		sheet.area(signs, color, { name: "Tops" });
	} else {
		for (const sign of signs) {
			sheet.line(sign, { color, width: 1.1, isClosed: true });
		}

		sheet.dots(
			signs.map((sign): TVec => [sign[0][0], sign[0][1] + 5]),
			color,
			1.4,
		);
	}
};

/** Where a field comes past each of some levels, down a few upright lines across the map. */
export const drawCrossings = (
	{ width, height }: TMapSheet,
	uprights: number[],
	fieldAt: (x: number, y: number) => number,
	levels: number[],
	write: (at: TVec, level: number) => void,
) => {
	const step = 14;

	for (const share of uprights) {
		const x = share * width;
		let last = fieldAt(x, -height / 2);

		for (let y = step - height / 2; y < height / 2 - 8; y += step) {
			const next = fieldAt(x, y);

			for (const level of levels) {
				if (last < level !== next < level) {
					write([x, y - step + (step * (level - last)) / (next - last)], level);
				}
			}

			last = next;
		}
	}
};

/** Numbers along the heavy contour lines, each turned as its line runs. */
export const drawContourNumbers = (
	sheet: TMapSheet,
	heavy: { spots: TVec[]; level: number }[],
	color: string,
	halo: string,
) => {
	if (sheet.own.climb > 0) {
		// Lines that climb take their numbers with them, along a few upright lines.
		const style = { color, size: 7.5, align: "center", halo, face: "plain" } as const;
		sheet.ready(style);
		const levels = [...new Set(heavy.map(({ level }) => level))];
		const uprights = [-0.33, 0.02, 0.36].slice(0, Math.round(sheet.share("names") * 3));
		drawCrossings(sheet, uprights, sheet.land.heightAt, levels, (at, level) =>
			sheet.write(String(sheet.metersOf(level)), at, style),
		);

		return;
	}

	const wanted = heavy
		.filter(({ spots }) => spots.length > 30)
		.sort((a, b) => b.spots.length - a.spots.length)
		.slice(0, Math.round(14 * Math.min(sheet.share("names") * 1.2, 1)));

	for (const { spots, level } of wanted) {
		for (const share of [0.31, 0.62, 0.12, 0.8]) {
			const { at, way } = alongLine(spots, share);

			if (!sheet.hasRoom(at, 13, 8)) {
				continue;
			}

			// In steps of 15 degrees, so a turned digit is seldom a shape of its own.
			const angle = (Math.atan2(way[1], way[0]) * 180) / Math.PI;
			let turn = Math.round(angle / 15) * 15;
			turn = turn > 90 ? turn - 180 : turn < -90 ? turn + 180 : turn;
			sheet.keep(at, 13, 8);
			sheet.write(String(sheet.metersOf(level)), at, {
				color,
				size: 7.5,
				align: "center",
				halo,
				turn,
				face: "plain",
			});
			break;
		}
	}
};

const PLANE: TVec[] = [
	[1, 0],
	[0.62, 0.13],
	[0.22, 0.14],
	[-0.2, 0.95],
	[-0.42, 0.95],
	[-0.2, 0.14],
	[-0.62, 0.1],
	[-0.82, 0.38],
	[-0.98, 0.38],
	[-0.86, 0],
	[-0.98, -0.38],
	[-0.82, -0.38],
	[-0.62, -0.1],
	[-0.2, -0.14],
	[-0.42, -0.95],
	[-0.2, -0.95],
	[0.22, -0.14],
	[0.62, -0.13],
];
const SHIP: TVec[] = [
	[1, 0],
	[0.55, 0.3],
	[-0.8, 0.3],
	[-0.95, 0],
	[-0.8, -0.3],
	[0.55, -0.3],
];
const ARROW: TVec[] = [
	[1, 0],
	[-0.7, 0.7],
	[-0.3, 0],
	[-0.7, -0.7],
];
const CARS: TVec[] = [
	[1, 0.24],
	[-1, 0.24],
	[-1, -0.24],
	[1, -0.24],
];
const TRAVELERS = { plane: PLANE, ship: SHIP, arrow: ARROW, train: CARS };

/** What goes by along lines as the map flows. */
export const drawTravelers = (
	sheet: TMapSheet,
	lines: TVec[][],
	{
		kind,
		color,
		size = 11,
		each,
		line,
	}: {
		kind: keyof typeof TRAVELERS | "dot";
		color: string;
		size?: number;
		each?: number;
		line?: string;
	},
) => {
	const going = sheet.travelers(
		lines.filter((one) => one.length > 1),
		each,
	);

	if (kind === "dot") {
		sheet.area(
			going.map(({ at, size: share }) => ringOf(at, Math.max(size * share, 0.01), 14)),
			color,
			{ name: "Travelers", ...(line && { line: { color: line, width: 1.2 } }) },
		);

		return;
	}

	for (const { at, way, size: share } of going) {
		sheet.area([sheet.placed(TRAVELERS[kind], at, Math.max(size * share, 0.01), way)], color, {
			name: "Travelers",
			...(line && { line: { color: line, width: 1.2 } }),
		});
	}
};

/** Small trees all over the woods. */
/** Far more than any sheet of an ordinary size has room for: only the largest are thinned by it. */
const MOST_TREES = 14_000;

export const drawTrees = (sheet: TMapSheet, color: string, size: number, apart: number) => {
	const amount = sheet.share("woods");

	if (amount <= 0) {
		return;
	}

	const { woodAt } = sheet.places();
	const random = sheet.random(60);
	const trees: TVec[][] = [];
	const [columns, rows] = [
		Math.ceil(sheet.width / apart),
		Math.ceil(sheet.height / (apart * 0.72)),
	];

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const [jx, jy, large, chance] = [random(), random(), random(), random()];
			const at: TVec = [
				(c + jx * 0.9 - columns / 2) * apart,
				(r + jy * 0.9 - rows / 2) * apart * 0.72,
			];

			if (
				trees.length < MOST_TREES &&
				sheet.isDry(at) &&
				woodAt(at[0], at[1]) > 0.5 - amount * 1.1 + chance * 0.4 &&
				sheet.land.heightAt(at[0], at[1]) < 0.72
			) {
				const s = size * (0.75 + large * 0.5);
				trees.push(
					sheet.placed(
						[
							[0, -1.35],
							[0.62, 0.35],
							[-0.62, 0.35],
						],
						at,
						s,
					),
				);
			}
		}
	}

	sheet.area(trees, color, { name: "Trees" });
};

/** What was put on the map by hand, over everything the style draws. */
export const drawPieces = (sheet: TMapSheet) => {
	const { inks, own } = sheet;
	const unitOf = Math.min(sheet.width, sheet.height);

	for (const piece of own.pieces) {
		const at = sheet.placeOf(piece);
		const radius = Math.max((piece.size * unitOf) / 2, 4);
		const accent = inks.accent;

		switch (piece.kind) {
			case "airfield": {
				const s = clamp(radius * 0.35, 9, 60);
				sheet.area([ringOf(at, s)], accent, { line: { color: inks.paper, width: 2 } });

				for (const share of [0.09, 0.3]) {
					sheet.line([out(at, share, s * 0.72), out(at, share + 0.5, s * 0.72)], {
						color: inks.paper,
						width: s * 0.26,
					});
				}

				break;
			}
			case "flag": {
				const s = clamp(radius * 0.4, 12, 90);
				sheet.line([at, [at[0], at[1] - s * 1.6]], {
					color: inks.ink,
					width: s * 0.1,
					isRound: true,
				});
				sheet.area(
					[
						[
							[at[0], at[1] - s * 1.6],
							[at[0] + s, at[1] - s * 1.25],
							[at[0], at[1] - s * 0.9],
						],
					],
					accent,
				);
				break;
			}
			case "cross": {
				const s = clamp(radius * 0.4, 9, 120);

				for (const [a, b] of [
					[-1, -1],
					[-1, 1],
				]) {
					sheet.line(
						[
							[at[0] + a * s, at[1] + b * s],
							[at[0] - a * s * 1.06, at[1] - b * s * 0.94],
						],
						{ color: accent, width: s * 0.3, isRound: true },
					);
				}

				break;
			}
			case "target":
				for (const by of [1, 0.62, 0.24]) {
					sheet.line(ringOf(at, radius * by, 64), {
						color: accent,
						width: clamp(radius * 0.035, 1, 5),
						isClosed: true,
					});
				}

				for (let i = 0; i < 4; i++) {
					sheet.line([out(at, i / 4, radius * 0.8), out(at, i / 4, radius * 1.2)], {
						color: accent,
						width: clamp(radius * 0.035, 1, 5),
					});
				}

				break;
			case "zone": {
				const random = sheet.random(200 + piece.id.length);
				const outline = blobOf(at, radius, random, { unevenness: 0.16, sides: 14 });
				sheet.area([outline], withAlpha(accent, 0.16), {
					name: "Zone",
					line: { color: accent, width: 2.2 },
				});
				break;
			}
			case "compass":
				drawCompassStar(sheet, at, radius, { ink: inks.ink, paper: inks.paper, accent });
				break;
			default:
				break;
		}
	}
};

/** Clouds that drift over, each with its shadow on the land. */
export const drawClouds = (
	sheet: TMapSheet,
	fieldOf: (shift: number) => (x: number, y: number) => number,
) => {
	const { clouds } = sheet.own;

	if (clouds <= 0) {
		return;
	}

	const field = fieldOf(sheet.flow);
	const level = 0.86 - clouds * 0.42;
	const shadow = sheet.gridOf((x, y) => field(x - 26, y - 30), 14);
	sheet.fillWhere(shadow, level, "#0000002b", "Cloud shadow");
	const grid = sheet.gridOf(field, 11);
	const white = sheet.inks.isDark ? mixColors(sheet.inks.paper, "#ffffff", 0.45) : "#ffffff";
	sheet.fillWhere(grid, level, withAlpha(white, 0.55), "Cloud");
	sheet.fillWhere(grid, level + 0.05, withAlpha(white, 0.6), "Cloud");
	sheet.fillWhere(grid, level + 0.1, withAlpha(white, 0.7), "Cloud");
};

/** Where the paper has been folded: a crease, light on one side of it and dark on the other. */
export const drawFolds = (sheet: TMapSheet) => {
	const { folds } = sheet.own;

	if (folds <= 0) {
		return;
	}

	const [halfX, halfY] = [sheet.width / 2, sheet.height / 2];
	const { pen, put } = sheet;
	const columns = Math.max(Math.round(sheet.width / 230), 2);
	const rows = Math.max(Math.round(sheet.height / 330), 2);
	const flat = (x: number, y: number) => put([x, y], 0);
	const band = (x0: number, y0: number, x1: number, y1: number, color: string) => {
		pen.area([[flat(x0, y0), flat(x1, y0), flat(x1, y1), flat(x0, y1)]], color, "Fold");
	};
	const creases = [
		...Array.from({ length: columns - 1 }, (_, i) => ({
			at: ((i + 1) / columns - 0.5) * sheet.width,
			isUp: true,
			isIn: i % 2 === 0,
		})),
		...Array.from({ length: rows - 1 }, (_, i) => ({
			at: ((i + 1) / rows - 0.5) * sheet.height,
			isUp: false,
			isIn: i % 2 === 1,
		})),
	];

	for (const { at, isUp, isIn } of creases) {
		const [first, second] = isIn ? ["#000000", "#ffffff"] : ["#ffffff", "#000000"];

		for (const [by, share] of [
			[34, 0.05],
			[20, 0.06],
			[9, 0.08],
			[3, 0.12],
		]) {
			for (const [color, from, to] of [
				[first, at - by, at],
				[second, at, at + by],
			] as const) {
				const ink = withAlpha(color, Math.round(folds * share * 1000) / 1000);

				if (isUp) {
					band(from, -halfY - 4, to, halfY + 4, ink);
				} else {
					band(-halfX - 4, from, halfX + 4, to, ink);
				}
			}
		}
	}
};

/** The ink that reads best on a color. */
export const inkOn = (color: string, dark: string, light: string) =>
	isDarkColor(color) ? light : dark;

export const numberOf = (share: number, from: number, to: number) =>
	Math.floor(from + mod(share, 1) * (to - from + 1));

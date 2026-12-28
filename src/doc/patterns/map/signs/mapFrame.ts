import { turnOf } from "#/doc/patterns/coral/coralGrowth";
import { withAlpha } from "#/lib/color";
import { clamp, mod, type TVec } from "#/lib/math";

import { type TMapSheet } from "../mapSheet";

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

export const numberOf = (share: number, from: number, to: number) =>
	Math.floor(from + mod(share, 1) * (to - from + 1));

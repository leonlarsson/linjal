import { type TVec } from "#/lib/math";

import { ringOf } from "../mapLines";
import { type TMapSheet } from "../mapSheet";

import { out } from "./mapFrame";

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

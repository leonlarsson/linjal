import { mod, type TVec } from "#/lib/math";

import type { TLetterFace } from "../../../text/characters";
import { type IPenText, textWidth } from "../../shared/pen";
import type { ILabel } from "../mapLook";

import type { TMapBase } from "./mapBase";
import type { TMapPen } from "./mapPen";

type TFace = TLetterFace | "typewriter";

/** What's written on a map, each word kept off those that are there already. */
export const mapLetteringOf = (
	{ own, look, pen, inks, unit, width, height, heightAt, share }: TMapBase,
	{ put }: TMapPen,
) => {
	// Whatever is written keeps off what's written already.
	const taken: [number, number, number, number][] = [];
	const [halfX, halfY] = [width / 2, height / 2];
	const edge = own.hasFrame ? 46 : 6;
	const isFree = (x0: number, y0: number, x1: number, y1: number) =>
		x0 > edge - halfX &&
		x1 < halfX - edge &&
		y0 > edge - halfY &&
		y1 < halfY - edge &&
		taken.every(([a, b, c, d]) => x1 <= a || x0 >= c || y1 <= b || y0 >= d);

	const keep = ([x, y]: TVec, reachX: number, reachY = reachX) => {
		taken.push([x - reachX, y - reachY, x + reachX, y + reachY]);
	};

	const hasRoom = ([x, y]: TVec, reachX: number, reachY = reachX) =>
		isFree(x - reachX, y - reachY, x + reachX, y + reachY);

	const faceOf = (wanted: TFace = look.face) => {
		const face = own.lettering === "auto" ? wanted : own.lettering;

		return face === "typewriter" ? undefined : face;
	};

	const write = (
		words: string,
		at: TVec,
		{
			face,
			halo,
			size,
			...rest
		}: Omit<IPenText, "face" | "halo"> & {
			face?: TFace;
			halo?: string | null;
		},
	) => {
		pen.text(words, put(at), {
			...rest,
			size: size * unit * own.letterSize,
			face: faceOf(face),
			...(halo && { halo }),
		});
	};

	const ready = (
		{ face, halo, size, ...rest }: Parameters<typeof write>[2],
		characters?: string,
	) => {
		pen.ready(
			{
				...rest,
				size: size * unit * own.letterSize,
				face: faceOf(face),
				...(halo && { halo }),
			},
			characters,
		);
	};

	const sizeOf = (lines: string[], size: number, face?: TFace, spacing = 0) => {
		const large = size * own.letterSize;

		return [
			Math.max(...lines.map((one) => textWidth(one, { size: large, face: faceOf(face), spacing }))),
			lines.length * large * 1.12,
		];
	};

	const names = share("names");
	let asked = 0;
	/**
	 * Words beside a place, wherever there's room for them.
	 * False if there's none.
	 * Each time one is asked for it's told whether it shows by how many names there are.
	 */
	const label = (at: TVec, lines: string[], wants: ILabel) => {
		const {
			color,
			size = 10,
			face,
			gap = 7,
			steps = 0,
			halo = inks.paper,
			box: filled,
			...rest
		} = wants;
		const [wide, tall] = sizeOf(lines, size, face, rest.spacing);
		const [w, h] = filled ? [wide + 7, tall + 5] : [wide, tall];
		const isShown = mod(asked++ * 0.618, 1) < names * 1.001;
		const besides = (gap: number): TVec[] => [
			[gap, -h / 2],
			[-gap - w, -h / 2],
			[-w / 2, gap],
			[-w / 2, -gap - h],
			[gap * 0.8, gap * 0.6],
			[gap * 0.8, -gap * 0.6 - h],
			[-gap * 0.8 - w, gap * 0.6],
			[-gap * 0.8 - w, -gap * 0.6 - h],
		];
		const spots: TVec[] = wants.isCentered
			? [[-w / 2, -h / 2]]
			: Array.from({ length: steps + 1 }, (_, i) => besides(gap + i * 5)).flat();

		for (const [dx, dy] of spots) {
			const [x, y] = [at[0] + dx, at[1] + dy];

			if (Math.abs(x + w / 2) + w / 2 > width / 2 || Math.abs(y + h / 2) + h / 2 > height / 2) {
				// Cut off by the edge, a word is only half of one.
				continue;
			}

			if (!wants.isCentered && !isFree(x - 1, y - 1, x + w + 1, y + h + 1)) {
				continue;
			}

			taken.push([x, y, x + w, y + h]);

			if (!isShown) {
				return true;
			}

			if (filled) {
				pen.lift();
				// Its box and letters stand together, however the land rises under them.
				const [px, py] = put([x, y], heightAt(at[0], at[1]));
				pen.area(
					[
						[
							[px, py],
							[px + w * unit, py],
							[px + w * unit, py + h * unit],
							[px, py + h * unit],
						],
					],
					filled,
					"Box",
					null,
					{ line: { color, width: 1.1 * unit } },
				);
			}

			const large = size * own.letterSize;
			lines.forEach((words, i) => {
				const left = x + (filled ? 3.5 : 0);
				const middle = y + (filled ? 2.5 : 0) + (i + 0.56) * large * 1.12;
				pen.text(words, put([left, middle], heightAt(at[0], at[1])), {
					color,
					size: large * unit,
					face: faceOf(face),
					...(rest.isBold && { isBold: true }),
					...(rest.spacing && { spacing: rest.spacing }),
					...(!filled && halo && { halo }),
				});
			});

			return true;
		}

		return false;
	};

	return { keep, hasRoom, write, ready, label, sizeOf };
};

import { GRAIN_TILE, grainDataUrl } from "#/doc/look/grain";
import { boxOfSheet, inkUrl } from "#/doc/look/marbled/inkPicture";
import type { ISpecksPaint, TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { SPECK_TILE, speckUrl } from "#/doc/look/specks";
import { pictureUrl } from "#/doc/pixels/picture/draw";
import { numberOf } from "#/doc/svg/compact/shortPaths";

import { type INode, node } from "../nodes";
import { type ISlot, Rows } from "../tracks";

import { MotionValues } from "./motionValues";
import { SHARE_TOLERANCE } from "./precision";
import { columnsOf, type ISaid } from "./written";

/** What fills and strokes, as they change through the loop. */
export class MotionPaints extends MotionValues {
	protected gradientId(
		paint: Extract<TResolvedPaint, { stops: unknown }>,
		rows: Rows,
		from: number,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	) {
		const names = paint.kind === "linear" ? ["x1", "y1", "x2", "y2"] : ["cx", "cy", "r"];
		const first = rows.row(0);
		const length =
			paint.kind === "linear"
				? Math.hypot(first[2] - first[0], first[3] - first[1])
				: Math.abs(first[2]);
		// A hair of a gradient's own length can't be seen, however fine the picture.
		const allowed = Math.max(tolerance, length / 600);
		const gradient = node(`${paint.kind}Gradient`, [["gradientUnits", "userSpaceOnUse"]]);
		names.forEach((name, column) => {
			this.putNumber(gradient, name, columnsOf(rows, [column]), from, allowed, isUnseen);
		});

		for (let at = names.length; at < rows.size; at += 5) {
			const stop = node("stop");
			this.putNumber(stop, "offset", columnsOf(rows, [at]), from, SHARE_TOLERANCE, isUnseen, "0");
			this.putColor(
				stop,
				"stop-color",
				"stop-opacity",
				rows,
				from,
				[at + 1, at + 2, at + 3, at + 4],
				isUnseen,
			);
			gradient.inside.push(stop);
		}

		return this.define(gradient);
	}

	/** Specks from a tile whose picture is written once. Thrown anew they're elsewhere, never on the way. */
	protected specksId(
		paint: ISpecksPaint,
		places: Rows,
		from: number,
		isUnseen: (at: number) => boolean,
	) {
		const across = String(SPECK_TILE);
		const image = this.define(
			node("image", [
				["href", speckUrl(paint)],
				["width", across],
				["height", across],
			]),
		);
		const side = numberOf(SPECK_TILE * paint.size, 3);
		const pattern = node(
			"pattern",
			[
				["patternUnits", "userSpaceOnUse"],
				["width", side],
				["height", side],
			],
			[
				node("use", [
					["href", `#${image}`],
					["transform", `scale(${numberOf(paint.size, 5)})`],
				]),
			],
		);
		["x", "y"].forEach((name, column) => {
			const keys: ISaid[] = [];

			for (let at = 0; at < places.stored; at++) {
				if (!isUnseen(at) || places.isStill) {
					const time = this.times[from + at];
					keys.push({ time, text: numberOf(places.row(at)[column], 2), curve: null });
				}
			}

			pattern.attributes.set(name, keys[0]?.text ?? "0");
			const motion = this.motion(`animate attributeName="${name}"`, keys, true);

			if (motion) {
				pattern.motions.push(motion);
			}
		});

		return this.define(pattern);
	}

	protected putPaint(
		onto: INode,
		name: "fill" | "stroke",
		paint: TResolvedPaint,
		rows: Rows,
		slot: ISlot,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	) {
		if (paint.kind === "solid") {
			this.putColor(onto, name, `${name}-opacity`, rows, slot.from, [0, 1, 2, 3], isUnseen);

			return;
		}

		if (paint.kind === "grain") {
			const side = numberOf(GRAIN_TILE * paint.size, 3);
			const id = this.define(
				node(
					"pattern",
					[
						["patternUnits", "userSpaceOnUse"],
						["width", side],
						["height", side],
					],
					[
						node("image", [
							["href", grainDataUrl(paint)],
							["width", side],
							["height", side],
							["preserveAspectRatio", "none"],
						]),
					],
				),
			);
			onto.attributes.set(name, `url(#${id})`);

			return;
		}

		if (paint.kind === "pixels") {
			// One picture across the box it's laid in, its pixels kept as squares.
			const { x, y, width, height, picture } = paint;
			const box: [string, string][] = [
				["width", numberOf(width, 3)],
				["height", numberOf(height, 3)],
			];
			const id = this.define(
				node(
					"pattern",
					[
						["patternUnits", "userSpaceOnUse"],
						["x", numberOf(x, 3)],
						["y", numberOf(y, 3)],
						...box,
					],
					[
						node("image", [
							["href", pictureUrl(picture)],
							...box,
							["preserveAspectRatio", "none"],
							["style", "image-rendering:pixelated"],
						]),
					],
				),
			);
			onto.attributes.set(name, `url(#${id})`);

			return;
		}

		if (paint.kind === "marbled") {
			const { x, y, width, height } = boxOfSheet(paint);
			const box: [string, string][] = [
				["width", numberOf(width, 3)],
				["height", numberOf(height, 3)],
			];
			const id = this.define(
				node(
					"pattern",
					[
						["patternUnits", "userSpaceOnUse"],
						["x", numberOf(x, 3)],
						["y", numberOf(y, 3)],
						...box,
					],
					[node("image", [["href", inkUrl(paint)], ...box, ["preserveAspectRatio", "none"]])],
				),
			);
			onto.attributes.set(name, `url(#${id})`);

			return;
		}

		if (paint.kind === "specks") {
			onto.attributes.set(name, `url(#${this.specksId(paint, rows, slot.from, isUnseen)})`);

			return;
		}

		if (paint.kind === "conic") {
			this.putColor(onto, name, `${name}-opacity`, rows, slot.from, [5, 6, 7, 8], isUnseen);

			return;
		}

		onto.attributes.set(
			name,
			`url(#${this.gradientId(paint, rows, slot.from, tolerance, isUnseen)})`,
		);
	}
}

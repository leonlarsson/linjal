import { lerp, type TVec } from "#/lib/math";

import { frontAcross, isAllPaint, paintsOf, wipedPaint } from "../paints";
import { type TStage } from "../stage";
import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

export const WIPE: IReadyMotion = {
	id: "wipe",
	name: "Wipe",
	family: "in",
	hint: "Uncovered by a soft edge that passes over all of it, and covered again behind it.",
	length: 1.3,
	turnShare: 1,
	order: null,
	cutsWords: false,
	make: (stage) => {
		const angles: Partial<Record<TStage["order"], number>> = {
			rightToLeft: 180,
			topToBottom: 90,
			bottomToTop: -90,
		};
		const angle = angles[stage.order] ?? 18;
		const shapes = stage.parts.flatMap((part) => part.shapes);
		const passes = [
			{ at: stage.start, span: stage.inLength, ease: EASE.passOn, goesOut: false },
			...(stage.goesOut
				? [{ at: stage.outStart, span: stage.outLength, ease: EASE.passOff, goesOut: true }]
				: []),
		];
		const isPlain = shapes.every(
			(shape) => isAllPaint(shape) && paintsOf(shape).every(({ paint }) => paint.kind === "solid"),
		);

		if (isPlain) {
			const front = frontAcross(
				shapes,
				angle,
				Math.max(stage.width, stage.height) * 0.32 * lerp(0.3, 1, Math.min(stage.amount, 1.5)),
			);

			for (const shape of shapes) {
				for (const { property, paint } of paintsOf(shape)) {
					for (const pass of passes) {
						stage.setting(shape.id, property, wipedPaint(shape, paint, front, pass));
					}
				}
			}

			return;
		}

		// A soft edge can't cross a gradient.
		// So everything's seen through a window with a clean one, which slides over the drawing and on.
		const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
		const across = Math.hypot(stage.width, stage.height) / 2 + 2;
		// Only as long as the drawing is that way, so it's there from the first moment.
		const reach = (Math.abs(cos) * stage.width + Math.abs(sin) * stage.height) / 2 + 2;
		const at = (along: number, aside: number): TVec => [
			stage.middle[0] + cos * along - sin * aside,
			stage.middle[1] + sin * along + cos * aside,
		];
		const masks = stage.hideOutside(
			stage.parts,
			[at(-reach, -across), at(reach, -across), at(reach, across), at(-reach, across)],
			"Wipe",
		);

		for (const mask of masks) {
			for (const [path, way] of [
				["transform.x", cos],
				["transform.y", sin],
			] as const) {
				stage.setting(
					mask.id,
					path,
					passes
						.map(({ at: from, ease }, i) => ({
							at: from,
							value: i === 0 ? -way * reach * 2 : 0,
							ease,
						}))
						.flatMap((key, i) => [
							key,
							{
								at: passes[i].at + passes[i].span,
								value: passes[i].goesOut ? way * reach * 2 : 0,
							},
						]),
				);
			}
		}
	},
};

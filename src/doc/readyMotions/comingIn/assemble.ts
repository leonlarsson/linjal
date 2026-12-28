import { lerp } from "#/lib/math";

import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

import { leaning } from "./parts";

export const ASSEMBLE: IReadyMotion = {
	id: "assemble",
	name: "Assemble",
	family: "in",
	hint: "Scattered pieces fly together on curved paths, each turning into its place.",
	length: 1.7,
	turnShare: 0.62,
	order: "random",
	cutsWords: true,
	whyOff: (stage) => (stage.parts.length < 2 ? "Needs more than one part to put together." : null),
	make: (stage) => {
		for (const part of stage.parts) {
			const [dx, dy] = [part.middle[0] - stage.middle[0], part.middle[1] - stage.middle[1]];
			const flies = 1 - Math.min(part.bulk * 3, 1);
			const own = Math.atan2(dy, dx) + (stage.chance(part, "way") - 0.5) * 2.4;
			const far =
				stage.size *
				(0.55 + 0.5 * stage.chance(part, "far")) *
				lerp(0.6, 1, stage.amount / 2 + 0.5) *
				flies;
			const [x, y] = [Math.cos(own) * far, Math.sin(own) * far * 0.9];
			const turn =
				(stage.chance(part, "turn") < 0.5 ? -1 : 1) *
				(50 + 120 * stage.chance(part, "spin")) *
				leaning(part) *
				stage.amount;
			const size = lerp(0.72, lerp(0.35, 0.8, stage.chance(part, "size")), flies);
			const { at, span } = stage.comesIn(part);
			stage.pose(part, [
				{ at, x, ease: [0.12, 0.9, 0.28, 1] },
				{ at: at + span, x: 0 },
			]);
			stage.pose(part, [
				{ at, y, ease: [0.5, 0.1, 0.18, 1] },
				{ at: at + span, y: 0 },
			]);
			stage.pose(part, [
				{ at, scale: size, rotation: turn, ease: EASE.settle },
				{ at: at + span, scale: 1, rotation: 0 },
			]);
			stage.pose(part, [
				{ at, opacity: 0, ease: "easeOut" },
				{ at: at + span * 0.26, opacity: 1 },
			]);

			if (stage.goesOut) {
				const out = stage.goesOutAt(part);
				const { at: from, span: long } = out;
				stage.pose(part, [
					{ at: from, x: 0, ease: EASE.swing },
					{ at: from + long * 0.3, x: -x * 0.05, ease: [0.6, 0, 0.9, 0.5] },
					{ at: from + long, x: x * 1.15 },
				]);
				stage.pose(part, [
					{ at: from, y: 0, ease: EASE.swing },
					{ at: from + long * 0.3, y: -y * 0.05, ease: [0.8, 0, 0.9, 0.4] },
					{ at: from + long, y: y * 1.15 },
				]);
				stage.pose(part, [
					{ at: from + long * 0.3, scale: 1, rotation: 0, ease: EASE.leave },
					{ at: from + long, scale: size, rotation: -turn },
				]);
				stage.pose(part, [
					{ at: from + long * 0.72, opacity: 1, ease: "linear" },
					{ at: from + long, opacity: 0 },
				]);
			}
		}
	},
};

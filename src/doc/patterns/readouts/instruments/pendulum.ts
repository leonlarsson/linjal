import { arcOf } from "#/doc/patterns/shared/pen";
import { degToRad, seededRandom, TAU, type TVec } from "#/lib/math";

import {
	count,
	fixed,
	type IInstrument,
	middleIn,
	padded,
	reachIn,
	spanOf,
} from "../instrumentParts";

export const PENDULUM: IInstrument = {
	title: "PENDULUM",
	code: "PD",
	isRound: true,
	draw: ({ pen, box, time, seed, inks, detail, thin }) => {
		const random = seededRandom(seed);
		const radius = reachIn(box);
		const [cx, cy] = middleIn(box);
		const from: TVec = [cx, cy - radius * 0.92];
		const long = radius * 1.7;
		const wide = degToRad(24 + random() * 9);
		const laps = 2;
		const angleAt = (when: number) => Math.sin(when * TAU * laps) * wide;
		const bobAt = (angle: number): TVec => [
			from[0] + Math.sin(angle) * long,
			from[1] + Math.cos(angle) * long,
		];
		const shots = count(9, 41, detail);

		// Half a swing, flashed at even times: close together where it turns.
		for (let i = 0; i < shots; i++) {
			const angle = Math.sin((i / (shots - 1) - 0.5) * Math.PI) * wide;
			const bob = bobAt(angle);
			pen.line([from, bob], { color: inks.faint, width: thin });
			pen.line(arcOf(bob, [radius * 0.07, radius * 0.07]), {
				color: inks.mid,
				width: thin,
				isClosed: true,
			});
		}

		pen.line(spanOf(-wide * 1.12, wide * 1.12, 40, bobAt), {
			color: inks.ink,
			width: thin,
			dash: 3,
		});
		pen.line(
			[
				[cx - radius * 0.3, from[1]],
				[cx + radius * 0.3, from[1]],
			],
			{ color: inks.ink, width: thin * 2.4 },
		);
		const bob = bobAt(angleAt(time));
		pen.line([from, bob], { color: inks.accent, width: thin * 1.8 });
		pen.area([arcOf(bob, [radius * 0.09, radius * 0.09])], inks.accent, "Bob");

		return [
			{ label: "FLASHES", value: String(shots) },
			{ label: "SWING", value: `${padded((wide * 360) / Math.PI, 2)}°` },
			{ label: "ANGLE", value: `${fixed((angleAt(time) * 180) / Math.PI, 1)}°`, isLive: true },
		];
	},
};

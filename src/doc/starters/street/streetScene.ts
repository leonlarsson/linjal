import { effect } from "#/doc/starters/street/streetPlan";
import { scaleAt } from "#/doc/starters/streetKit";
import { withAlpha } from "#/lib/color";
import { seededRandom, type TVec } from "#/lib/math";

import type { TTrack } from "../../schema/animation";
import type { TShape } from "../../schema/shape";
import { flicker, gradient, oval, PAGE_HEIGHT, patch, radial, spot } from "../streetKit";

/** The street as it's drawn: its shapes by how far off they are, what moves, and the light they all share. */
export const newStreet = () => {
	const random = seededRandom(7);

	const between = (from: number, to: number) => from + (to - from) * random();

	const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];

	const scene: { depth: number; shape: TShape }[] = [];

	const tracks: TTrack[] = [];

	const put = (depth: number, ...shapes: TShape[]) => {
		for (const shape of shapes) {
			scene.push({ depth, shape });
		}
	};

	/**
	 * The halo a bright sign has in wet air: wide, soft, and nothing to do with its outline.
	 * A long sign gets a row of them, since a halo is round.
	 * One that's given the moments its sign goes out dims with it.
	 */
	const bloom = (
		name: string,
		depth: number,
		at: TVec,
		rx: number,
		ry: number,
		color: string,
		share = 0.3,
		outages: [number, number][] = [],
	) => {
		const radius = Math.min(rx, ry);
		const reach = Math.max(rx, ry) - radius;
		const count = Math.max(Math.ceil(reach / (radius * 0.55)), 0) + 1;

		for (let i = 0; i < count; i++) {
			const along = count === 1 ? 0 : (i / (count - 1)) * 2 * reach - reach;
			const cx = at[0] + (rx > ry ? along : 0);
			const cy = at[1] + (rx > ry ? 0 : along);
			const halo = patch(
				`${name} halo`,
				oval(cx, cy, radius, radius, 20),
				radial(withAlpha(color, share / Math.sqrt(count)), withAlpha(color, 0), [0.5, 0.5], 0.5),
			);

			if (outages.length > 0) {
				tracks.push(flicker(halo, outages, 0.3));
			}

			put(depth + 0.004, halo);
		}
	};

	const reflect = (
		name: string,
		x: number,
		width: number,
		depth: number,
		color: string,
		reach = 1,
	) => {
		const [, top] = spot(0, 0, depth);
		const length = Math.min((PAGE_HEIGHT - top) * 0.9, 70 + 200 * scaleAt(depth)) * reach;
		const half = Math.max(width / 2, 3);
		const outline: TVec[] = [];
		const count = 6;

		for (let i = 0; i <= count; i++) {
			outline.push([x - half * (1 - (i / count) * 0.35), top + (length * i) / count]);
		}

		for (let i = count; i >= 0; i--) {
			outline.push([x + half * (1 - (i / count) * 0.35), top + (length * i) / count]);
		}

		put(
			depth + 0.3,
			patch(`${name} on the road`, outline, gradient(`${color}77`, `${color}00`), {
				blend: "screen",
				effects: [
					effect("wave", {
						amount: 1.6,
						cycleCount: 3,
						angle: 90,
						waveLength: 46,
						phase: random(),
					}),
				],
			}),
		);
	};

	return { random, between, pick, scene, tracks, put, bloom, reflect };
};

export type TStreet = ReturnType<typeof newStreet>;

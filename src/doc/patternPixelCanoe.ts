import { clamp } from "#/lib/math";

import { drawCrew, drawDog } from "./patternPixelCrew";
import type { TTone } from "./patternPixelScene";
import { chanceOf } from "./patternPixelSprites";
import { swaying } from "./patternPixelTime";

/** A canoe seen a little from above, with people in it, one of them or more with a paddle. */

export type TCanoeInk = "hull" | "inside" | "rim" | "skin" | "hair" | "wood" | "coat";
export type TCanoePut = (
	x: number,
	up: number,
	/** `isDry` for what the water doesn't show: a paddle's in it already. */
	tone: { ink: TCanoeInk; tone: number; who?: number; isDry?: boolean },
) => void;

/** How long a canoe is for how high the people in it sit. */
export const CANOE_LONG = 4.3;

/** How much of a stroke the paddle is in the water, pulled astern, before it's lifted ahead again. */
const PULL = 0.55;

interface ICanoe {
	tall: number;
	people: number;
	/** How far into a stroke the paddles are, from 0 to 1. */
	stroke: number;
	/** Whether they're out for fun, and what throws who does what then. */
	isLively: boolean;
	seed: number;
	flow: number;
}

/** Drawn with its bow to the right; `up` is from the water. */
export const drawCanoe = (
	put: TCanoePut,
	{ tall, people, stroke, isLively, seed, flow }: ICanoe,
) => {
	const long = Math.max(Math.round(tall * CANOE_LONG), 9);
	const half = long / 2;
	const side = Math.max(tall * 0.24, 1);
	// Its rim sweeps up to both ends; the hull under it, and the far side of it over the inside.
	const rimAt = (dx: number) => side + Math.abs(dx / half) ** 3.2 * tall * 0.2;
	const endAt = (dx: number) => Math.max(1 - Math.abs(dx / half) ** 7, 0);
	const open = Math.max(tall * 0.16, 1);
	/** Where the paddles are in the water. */
	const blades: number[] = [];

	for (let dx = -Math.round(half); dx <= half; dx++) {
		const rim = rimAt(dx);
		const far = rim + open * Math.max(1 - Math.abs(dx / half) ** 2.2, 0);

		for (let up = Math.round(rim); up <= Math.round(far); up++) {
			const isRim = up === Math.round(far);
			put(dx, up, isRim ? { ink: "rim", tone: 3 } : { ink: "inside", tone: dx % 7 === 0 ? 2 : 1 });
		}
	}

	const seats = Array.from({ length: people }, (_, i) =>
		people === 1 ? -half * 0.45 : -half * 0.68 + (i / (people - 1)) * half * 1.28,
	);
	const base = Math.round(side + open * 0.4);
	const lively =
		isLively && people > 0
			? drawCrew(put, {
					seats: seats.map((at, who) => ({
						x: Math.round(at),
						foot: base,
						high: tall * (who === 0 ? 0.92 : 0.8 + chanceOf(seed + 72, who) * 0.1),
						who,
					})),
					rim: Math.round(side),
					seed,
					stroke,
					pull: PULL,
					flow,
				})
			: null;

	if (lively && people < 3 && chanceOf(seed + 73, 1) < 0.45) {
		const x = Math.round(half * 0.12);
		drawDog(put, { x, foot: base, high: tall * 0.5, wag: swaying(flow, 32) });
	}

	(lively ? [] : seats).forEach((at, who) => {
		const paddles = who === 0 || who === people - 1;
		// Whoever sits astern is the largest.
		const high = tall * (who === 0 ? 0.76 : 0.6);
		const x = Math.round(at);
		const foot = Math.round(side + open * 0.4);
		const shoulder = foot + high * 0.56;
		const body = Math.max(high * 0.2, 1);

		for (let up = foot; up <= shoulder; up++) {
			const t = (up - foot) / Math.max(shoulder - foot, 1);
			const wide = body * (0.85 + t * 0.3);
			const lean = Math.round(t * high * 0.1);

			for (let dx = -Math.round(wide); dx <= Math.round(wide); dx++) {
				put(x + dx + lean, up, { ink: "coat", tone: dx < 0 ? 4 : t > 0.7 ? 3 : 2, who });
			}
		}

		const r = Math.max(high * 0.155, 0.8);
		const [hx, hy] = [x + Math.round(high * 0.13), shoulder + r * 1.15];

		for (let dy = -Math.round(r); dy <= Math.round(r); dy++) {
			for (let dx = -Math.round(r); dx <= Math.round(r); dx++) {
				if (Math.hypot(dx, dy) <= r + 0.35) {
					const isHair = dy > r * 0.15 || dx < -r * 0.4;
					put(
						hx + dx,
						Math.round(hy + dy),
						isHair ? { ink: "hair", tone: dy > 0 ? 2 : 1 } : { ink: "skin", tone: 4 },
					);
				}
			}
		}

		if (paddles) {
			// The paddle goes in ahead of whoever holds it.
			const isPulling = stroke < PULL;
			const along = isPulling ? stroke / PULL : 1 - (stroke - PULL) / (1 - PULL);
			const lift = isPulling ? 0 : Math.sin(Math.PI * along) * tall * 0.2;
			const px = x + high * (0.62 - along * 0.34);
			const py = shoulder + high * 0.12 + lift;
			const reach = py + tall * 0.12 - lift;

			if (isPulling) {
				blades.push(Math.round(px - high * 0.08));
			}

			for (let i = 0; i <= reach; i++) {
				const t = i / reach;
				const [cx, cy] = [Math.round(px - t * high * 0.08), Math.round(py - i)];
				put(cx, cy, { ink: "wood", tone: 4 });

				if (t > 0.78) {
					put(cx + 1, cy, { ink: "wood", tone: 3 });
				}
			}

			for (const grip of [0.98, 0.45]) {
				const from = [x + high * 0.16, shoulder - high * 0.06];
				const to = [px, py * grip + foot * (1 - grip)];
				const steps = Math.max(Math.round(Math.abs(to[0] - from[0])), 1);

				for (let i = 0; i <= steps; i++) {
					const t = i / steps;
					const [ax, ay] = [
						Math.round(from[0] + (to[0] - from[0]) * t),
						from[1] + (to[1] - from[1]) * t,
					];
					put(
						ax,
						Math.round(ay),
						t > 0.85 ? { ink: "skin", tone: 4 } : { ink: "coat", tone: 3, who },
					);
				}
			}
		}
	});

	for (let dx = -Math.round(half); dx <= half; dx++) {
		const rim = Math.round(rimAt(dx));
		const keel = Math.round((1 - endAt(dx)) * rim * 0.8);

		for (let up = keel; up <= rim; up++) {
			const t = (up - keel) / Math.max(rim - keel, 1);
			put(
				dx,
				up,
				up === rim
					? { ink: "rim", tone: 4 }
					: { ink: "hull", tone: clamp(Math.round(1 + t * 2.4), 1, 3) },
			);
		}
	}

	for (const draw of lively?.over ?? []) {
		draw();
	}

	return { long, blades: lively?.blades ?? blades };
};

export type TCanoeTones = (ink: TCanoeInk, tone: number, who: number) => TTone;

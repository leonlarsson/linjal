import type { TCanoePut } from "./patternPixelCanoe";
import { chanceOf } from "./patternPixelSprites";
import { swaying } from "./patternPixelTime";

/**
 * People out for the day: those at the ends paddle, and whoever sits between them turns round to
 * talk, waves to somebody on land, or points at the mountains. Now and then there's a dog in the bow.
 */

interface ISeat {
	/** The column they sit at, the row the seat is, and how high they are from there. */
	x: number;
	foot: number;
	high: number;
	who: number;
}

type TPose = "paddle" | "wave" | "point" | "talk" | "rest";

const POSES: TPose[] = ["talk", "wave", "point", "rest"];

type TMark = (x: number, up: number) => void;

/** A line as wide as it's told, from one place to another. */
const lineTo = (mark: TMark, [ax, ay]: [number, number], [bx, by]: [number, number], thick = 1) => {
	const steps = Math.max(Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))), 1);

	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const [x, y] = [Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t)];

		for (let k = 0; k < thick; k++) {
			mark(x, y - k);
		}
	}
};

interface ICrew {
	seats: ISeat[];
	/** The row of the hull's rim, and what throws who does what. */
	rim: number;
	seed: number;
	/** How far into a stroke the paddles are, from 0 to 1, and how much of it they're in the water. */
	stroke: number;
	pull: number;
	flow: number;
}

/**
 * Draws them in their seats, and gives what's to be drawn once the hull is before them: their
 * paddles, which go in on the near side, and where their blades are in the water.
 */
export const drawCrew = (put: TCanoePut, { seats, rim, seed, stroke, pull, flow }: ICrew) => {
	const over: (() => void)[] = [];
	const blades: number[] = [];
	const luckOf = (who: number, n: number) => chanceOf(seed + 71, who, n);
	/** No two of them do the same. */
	const first = Math.floor(luckOf(0, 1) * POSES.length);

	for (const { x, foot, high, who } of seats) {
		const isPaddling = who === 0 || who === seats.length - 1;
		const pose = isPaddling ? "paddle" : POSES[(first + who) % POSES.length];
		// Whoever talks has turned round to those behind.
		const way = pose === "talk" ? -1 : 1;
		const lean = isPaddling ? Math.round(high * 0.12) : 0;
		const shoulder = foot + high * 0.5;
		const half = Math.max(high * 0.17, 1);
		const coat = (tone: number) => ({ ink: "coat" as const, tone, who });

		for (let up = foot; up <= Math.round(shoulder); up++) {
			const t = (up - foot) / Math.max(shoulder - foot, 1);
			const wide = Math.round(half * (0.8 + Math.sin(Math.min(t * 1.2, 1) * 1.57) * 0.35));
			const at = x + Math.round(lean * t);

			for (let dx = -wide; dx <= wide; dx++) {
				// The light comes from over them, and their fronts are in their own shade.
				put(at + dx, up, coat(dx * way > wide * 0.3 ? 2 : t > 0.72 || dx === -wide * way ? 4 : 3));
			}
		}

		const [neck, r] = [x + lean, Math.max(high * 0.145, 1)];
		const [hx, hy] = [neck + Math.round(high * 0.05) * way, Math.round(shoulder + r * 1.25)];
		const hat = luckOf(who, 2);

		for (let dy = -Math.round(r); dy <= Math.round(r); dy++) {
			for (let dx = -Math.round(r); dx <= Math.round(r); dx++) {
				if (Math.hypot(dx, dy) > r + 0.35) {
					continue;
				}

				const isHair = dy > r * 0.3 || dx * way < -r * 0.25;
				put(hx + dx, hy + dy, isHair ? { ink: "hair", tone: 1 } : { ink: "skin", tone: 4 });
			}
		}

		if (hat < 0.6) {
			// A straw hat, or a cap of the coat's color, down over the brow.
			const ink = hat < 0.35 ? { ink: "rim" as const, tone: 4 } : coat(4);
			const brim = Math.round(r) + (hat < 0.35 && r > 1.2 ? 1 : 0);
			const brow = hy + Math.max(Math.round(r * 0.45), 1);

			for (let dx = -brim; dx <= brim; dx++) {
				put(hx + dx + (hat < 0.35 ? 0 : way), brow, ink);
			}

			for (let up = 1; up <= Math.max(Math.round(r * 0.75), 1); up++) {
				for (let dx = -Math.round(r * 0.7); dx <= Math.round(r * 0.7); dx++) {
					put(hx + dx, brow + up, ink);
				}
			}
		}

		const arm = Math.max(Math.round(high * 0.09), 1);
		const from: [number, number] = [neck, Math.round(shoulder - high * 0.06)];
		const reachTo = (to: [number, number]) => {
			lineTo((px, up) => put(px, up, coat(4)), from, to, arm);
			lineTo((px, up) => put(px, up, { ink: "skin", tone: 4 }), to, to, arm);
		};

		if (pose === "paddle") {
			const isPulling = stroke < pull;
			const along = isPulling ? stroke / pull : 1 - (stroke - pull) / (1 - pull);
			const lift = isPulling ? 0 : Math.sin(Math.PI * along) * high * 0.22;
			const grip: [number, number] = [neck + high * 0.2, shoulder + high * 0.24 + lift * 0.5];
			const blade: [number, number] = [neck + high * (0.95 - along * 0.5), -high * 0.06 + lift];
			const lower: [number, number] = [
				grip[0] + (blade[0] - grip[0]) * 0.4,
				grip[1] + (blade[1] - grip[1]) * 0.4,
			];

			if (isPulling) {
				blades.push(Math.round(blade[0]));
			}

			over.push(() => {
				lineTo((px, up) => put(px, up, { ink: "wood", tone: 4, isDry: true }), grip, blade);
				const flat: [number, number] = [
					blade[0] + (grip[0] - blade[0]) * 0.24,
					blade[1] + (grip[1] - blade[1]) * 0.24,
				];
				lineTo(
					(px, up) => {
						put(px, up, { ink: "wood", tone: 5, isDry: true });
						put(px + 1, up, { ink: "wood", tone: 3, isDry: true });
					},
					flat,
					blade,
				);
				reachTo([Math.round(grip[0]), Math.round(grip[1])]);
				reachTo([Math.round(lower[0]), Math.round(lower[1])]);
			});
		} else if (pose === "wave") {
			const swing = swaying(flow, 24, luckOf(who, 5)) * high * 0.1;
			reachTo([Math.round(neck - high * 0.4 + swing), Math.round(shoulder + high * 0.42)]);
		} else if (pose === "point") {
			reachTo([Math.round(neck + high * 0.48), Math.round(shoulder + high * 0.16)]);
		} else {
			// A hand on the rim beside them.
			reachTo([Math.round(neck + high * 0.3 * way), rim + 1]);
		}
	}

	return { over, blades };
};

/** A dog that sits up in the bow, with its nose in the wind. */
export const drawDog = (
	put: TCanoePut,
	{ x, foot, high, wag }: { x: number; foot: number; high: number; wag: number },
) => {
	const fur = (tone: number) => ({ ink: "wood" as const, tone });
	const [half, body] = [Math.max(high * 0.2, 1), high * 0.62];

	for (let up = foot; up <= foot + body; up++) {
		const t = (up - foot) / body;
		const wide = Math.round(half * (1.15 - t * 0.45));

		for (let dx = -wide; dx <= wide; dx++) {
			put(x + dx, up, fur(dx > wide * 0.4 ? 4 : 2));
		}
	}

	const [hx, hy, r] = [
		x + Math.round(half * 0.7),
		Math.round(foot + body + high * 0.1),
		high * 0.16,
	];

	for (let dy = -Math.round(r); dy <= Math.round(r); dy++) {
		for (let dx = -Math.round(r); dx <= Math.round(r * 2.1); dx++) {
			if (dx <= r || dy <= 0) {
				put(hx + dx, hy + dy, fur(dx > r ? 4 : 3));
			}
		}
	}

	put(hx + Math.round(r * 2.1), hy, { ink: "hair", tone: 0 });
	// One ear hangs, and its tail goes.
	lineTo((px, up) => put(px, up, fur(1)), [hx - r * 0.6, hy + r], [hx - r * 1.1, hy - r * 0.4]);
	lineTo(
		(px, up) => put(px, up, fur(2)),
		[x - half, foot + 1],
		[x - half - high * 0.24, foot + high * (0.3 + wag * 0.16)],
	);
};

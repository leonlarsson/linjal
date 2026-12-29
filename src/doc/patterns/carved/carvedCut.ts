import type { TPaint } from "#/doc/schema/paint";
import { lightnessOf, withAlpha } from "#/lib/color";
import { clamp, degToRad, type IBounds, lerp, mod, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { isInsideOutline } from "../shared/contours";
import { middleOf, simplified } from "../shared/outlines";
import type { TPen } from "../shared/pen";

import type { TCarvedInks } from "./carvedInks";
import { finely } from "./carvedPaper";

const SHADOW_STEPS = 9;
/** How far a wall turns before its next piece has a shade of its own. */
const TURN_STEP = 0.1;
/** How much of its own depth a piece of wall may bend before it's cut in two. */
const BEND = 0.24;
const BANDED_BEND = 0.14;
const RIM = 0.0016;

const dot = ([ax, ay]: TVec, [bx, by]: TVec) => ax * bx + ay * by;

export interface ICarvedStep {
	outlines: TVec[][];
	/** Whether a place is on the high side of its edge. */
	isUp: (at: TVec) => boolean;
	depth: number;
	top: string;
	wall: string;
	/** Colors in bands down its wall, besides its own. */
	bands?: string[];
	name: string;
	isPillar?: boolean;
}

export interface ICarvedEdges {
	/** Roughens a place on an edge, by no more than `far`. */
	rough: (at: TVec) => TVec;
	far: number;
	/** How close together an edge's points have to be to show it. */
	apart: number;
}

interface IWall {
	spots: TVec[];
	/** Straight out from it. */
	normal: TVec;
	near: number;
	/** A place its shades start from: the next piece's do too, so the two meet. */
	from: TVec;
}

const boundsOf = (spots: TVec[]): IBounds => {
	const bounds = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	};

	for (const [x, y] of spots) {
		bounds.minX = Math.min(bounds.minX, x);
		bounds.minY = Math.min(bounds.minY, y);
		bounds.maxX = Math.max(bounds.maxX, x);
		bounds.maxY = Math.max(bounds.maxY, y);
	}

	return bounds;
};

/** Which way each side of an outline faces, away from what it's round. */
const facingOf = (outline: TVec[], isUp: (at: TVec) => boolean, near: number) => {
	const all = outline.length;
	const normals = outline.map((from, i): TVec => {
		const to = outline[(i + 1) % all];
		const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;

		return [(to[1] - from[1]) / long, (from[0] - to[0]) / long];
	});
	let votes = 0;

	for (let i = 0; i < all; i += Math.max(Math.floor(all / 9), 1)) {
		const to = outline[(i + 1) % all];
		const [nx, ny] = normals[i];
		votes += isUp([
			(outline[i][0] + to[0]) / 2 + nx * near,
			(outline[i][1] + to[1]) / 2 + ny * near,
		])
			? -1
			: 1;
	}

	return votes >= 0 ? normals : normals.map(([x, y]): TVec => [-x, -y]);
};

/** What cuts steps into a picture, one over the other from the lowest up. */
export const cutterOf = (
	{ box, carved: own }: TPattern,
	pen: TPen,
	{ dark, lit }: Pick<TCarvedInks, "dark" | "lit">,
	edges: ICarvedEdges,
) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.min(width, height);
	const [cx, cy] = middleOf(box);
	const [sx, sy] = [box.minX + own.spreadX * width, box.minY + own.spreadY * height];
	const fall: TVec = [Math.cos(degToRad(own.fallAngle)), Math.sin(degToRad(own.fallAngle))];
	const light: TVec = [Math.cos(degToRad(own.lightAngle)), Math.sin(degToRad(own.lightAngle))];
	const bend = own.bandCount > 0 ? BANDED_BEND : BEND;
	// The more the light tells, the finer: a wall shouldn't show it's made of pieces.
	const turnStep = TURN_STEP / (1 + own.contrast * 1.8);
	const lean = (own.spread * 2) / short;
	const fallAt = ([x, y]: TVec): TVec => [fall[0] + (x - sx) * lean, fall[1] + (y - sy) * lean];
	/** The further along the fall, the nearer to whoever looks. */
	const nearOf = (at: TVec) =>
		dot([at[0] - cx, at[1] - cy], fall) + (lean * ((at[0] - sx) ** 2 + (at[1] - sy) ** 2)) / 2;
	const moved = (spots: TVec[], by: number) =>
		spots.map((spot): TVec => {
			const [dx, dy] = fallAt(spot);

			return [spot[0] + dx * by, spot[1] + dy * by];
		});

	const isInView = ({ minX, minY, maxX, maxY }: IBounds, by = 0) =>
		maxX + by > box.minX && minX - by < box.maxX && maxY + by > box.minY && minY - by < box.maxY;

	/** A flat top, lighter on the side the light comes from. */
	const flat = (color: string, { minX, minY, maxX, maxY }: IBounds): TPaint => {
		const reach = (Math.abs(light[0]) * width + Math.abs(light[1]) * height) / 2;
		const at = (by: number): TVec => [
			(cx + light[0] * by - minX) / (maxX - minX || 1),
			(cy + light[1] * by - minY) / (maxY - minY || 1),
		];

		return {
			kind: "linear",
			stops: [
				{ offset: 0, color: lit(color, own.topShade * 0.14) },
				{ offset: 1, color: dark(color, own.topShade * 0.65) },
			],
			gradientAngle: 90,
			gradientLine: [at(reach), at(-reach)],
			span: "shape",
		};
	};

	/** The pieces of wall that can be seen under an outline, each nearly straight. */
	const wallsUnder = (outline: TVec[], isUp: ICarvedStep["isUp"], depth: number): IWall[] => {
		const all = outline.length;
		const facing = facingOf(outline, isUp, short * 0.003);
		const isSeen = facing.map((normal, i) => dot(normal, fallAt(outline[i])) > 0.002);
		const walls: IWall[] = [];
		const start = Math.max(
			isSeen.findIndex((seen, i) => seen && !isSeen[mod(i - 1, all)]),
			0,
		);
		let run: TVec[] = [];
		let last: TVec = [0, 0];
		let [sum, turn, turned, long]: [TVec, number, number, number] = [[0, 0], 0, 0, 0];
		const end = () => {
			if (run.length > 1) {
				// Straight from end to end, so both its ends are as far along its shades.
				const [ax, ay] = run[0];
				const across: TVec = [last[1] - ay, ax - last[0]];
				const size = (Math.hypot(...across) || 1) * (dot(across, sum) < 0 ? -1 : 1);
				walls.push({
					spots: run,
					from: run[0],
					normal: [across[0] / size, across[1] / size],
					near: Math.round((Math.max(...run.map(nearOf)) / short) * 1e5),
				});
			}

			run = [];
			sum = [0, 0];
			long = 0;
		};

		for (let k = 0; k < all; k++) {
			const i = (start + k) % all;
			const next = outline[(i + 1) % all];

			if (!isSeen[i]) {
				end();
				continue;
			}

			const angle = Math.atan2(facing[i][1], facing[i][0]);
			const step = Math.hypot(next[0] - outline[i][0], next[1] - outline[i][1]);

			if (run.length > 0) {
				turned = Math.abs(mod(angle - turn + Math.PI, TAU) - Math.PI);

				if (
					(turned > turnStep && long > short * 0.003) ||
					(turned > 0.008 && turned * (long + step) > depth * bend)
				) {
					// Each laps a little over the next, so no line shows between them.
					const lap = Math.min((short * 0.006) / (step || 1), 1);
					run.push([lerp(last[0], next[0], lap), lerp(last[1], next[1], lap)]);
					end();
				}
			}

			if (run.length === 0) {
				run = [outline[i]];
				turn = angle;
			}

			run.push(next);
			last = next;
			sum = [sum[0] + facing[i][0] * step, sum[1] + facing[i][1] * step];
			long += step;
		}

		end();

		return walls;
	};

	const wallPaint = (
		{ from, normal }: IWall,
		{ depth, wall, bands = [] }: ICarvedStep,
		{ minX, minY, maxX, maxY }: IBounds,
	): TPaint => {
		const facing = dot(normal, light);
		const long = depth * dot(normal, fallAt(from));
		const shareOf = ([x, y]: TVec): TVec => [
			(x - minX) / (maxX - minX || 1),
			(y - minY) / (maxY - minY || 1),
		];
		const shaded = (color: string, down: number) =>
			dark(
				dark(
					facing > 0 ? lit(color, own.contrast * facing * 0.14) : color,
					clamp(own.contrast * (0.1 - facing * (facing > 0 ? 0.1 : 0.6)), 0, 1),
				),
				own.darkness * (down < 0.5 ? down * 1.1 : 0.1 + down * 0.9),
			);
		const cuts = own.bandCount + 1;
		const stops =
			own.bandCount > 0
				? Array.from({ length: cuts }, (_, i) => {
						const color = i === 0 ? wall : bands[(i - 1) % bands.length];

						return [
							{ offset: i / cuts, color: shaded(color, i / cuts) },
							{ offset: (i + 1) / cuts, color: shaded(color, (i + 1) / cuts) },
						];
					}).flat()
				: [0, 0.5, 1].map((offset) => ({ offset, color: shaded(wall, offset) }));

		return {
			kind: "linear",
			stops,
			gradientAngle: 90,
			gradientLine: [
				shareOf(from),
				shareOf([from[0] + normal[0] * long, from[1] + normal[1] * long]),
			],
			span: "shape",
		};
	};

	const cut = (step: ICarvedStep) => {
		const { rough, far, apart } = edges;
		const { outlines, isUp, depth, top, name } = step;
		const holes = new Set(
			outlines.flatMap((one, i) =>
				outlines.filter((other, j) => j !== i && isInsideOutline(other, one[0])).length % 2 === 1
					? [i]
					: [],
			),
		);

		if (own.shadowStrength > 0 && own.shadowLength > 0 && depth > 0) {
			// A pillar's points are kept: on a round one, which of them go would be a toss-up.
			const soft = step.isPillar
				? outlines
				: outlines.map((one) => simplified(one, short * 0.0025));

			for (let k = SHADOW_STEPS; k > 0; k--) {
				pen.area(
					soft.map((one) =>
						moved(one, depth + own.shadowLength * short * (k / SHADOW_STEPS) ** 1.4),
					),
					withAlpha(dark("#000000", 1), (own.shadowStrength * 0.95) / SHADOW_STEPS),
					`${name} shadow`,
					holes,
				);
			}
		}

		const walls = outlines
			.flatMap((outline) => wallsUnder(outline, isUp, Math.max(depth, short * 0.01)))
			.sort((a, b) => a.near - b.near);

		if (depth > 0) {
			// What's nearer covers what's behind it.
			for (const wall of walls) {
				// It starts a little under the top, or what's below would show as a line between them.
				const [nx, ny] = wall.normal;
				const lap = Math.max(far, short * 0.002);
				const under = wall.spots.map(([x, y]): TVec => [x - nx * lap, y - ny * lap]);
				const outline = [...under, ...moved(wall.spots, depth).reverse()];
				const bounds = boundsOf(outline);

				if (isInView(bounds)) {
					pen.area([outline], wallPaint(wall, step, bounds), `${name} wall`);
				}
			}
		}

		const tops = far > 0 ? outlines.map((one) => finely(one, apart).map(rough)) : outlines;
		pen.area(tops, flat(top, boundsOf(tops.flat())), `${name} top`, holes);

		if (own.rimStrength > 0) {
			const color = lit(top, own.rimStrength * (lightnessOf(top) > 0.5 ? 0.85 : 0.35));

			const width = short * RIM * own.rimWidth;

			for (const { spots } of walls) {
				const line = far > 0 ? finely(spots, apart, true).map(rough) : spots;
				const isShown = line.some(
					(at, i) => i > 0 && isInView(boundsOf([line[i - 1], at]), width / 2),
				);

				if (!isShown) {
					continue;
				}

				pen.line(line, {
					color,
					width,
					isRound: true,
				});
			}
		}

		pen.lift();
	};

	return { cut, flat, fallAt };
};

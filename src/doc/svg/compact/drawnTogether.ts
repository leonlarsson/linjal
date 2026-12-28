import { type IDisplayList, type IDrawGroup } from "#/doc/display/drawList";
import { boundsOfRun, type IRun, type ISide, runsOf } from "#/doc/geometry/pathRuns";
import { cutToBox } from "#/doc/geometry/smallestRepeat";
import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { type IBounds, IDENTITY, scaleOf, type TVec } from "#/lib/math";

import { isFolded, placeKey, turnedAlike } from "./joinedAreas";
import { NotCompactError, References } from "./references";
import { isEven, isSeeThrough, paintOf, strokeLook } from "./shortLook";
import { pathDataOf } from "./shortPaths";

export interface IDrawn {
	runs: IRun[];
	look: Map<string, string>;
	isArea: boolean;
	hasSeam: boolean;
	reach: number;
	opacity: number;
	clips: string[];
}

export const isRectOver = (run: IRun, view: IBounds) => {
	if (run.sides.length !== 4) {
		return false;
	}

	const isUpright = run.sides.every(
		({ from, to, handles }) =>
			!handles && (Math.abs(from[0] - to[0]) < 1e-6 || Math.abs(from[1] - to[1]) < 1e-6),
	);
	const { minX, minY, maxX, maxY } = boundsOfRun(run);

	return (
		isUpright &&
		minX <= view.minX + 1e-6 &&
		minY <= view.minY + 1e-6 &&
		maxX >= view.maxX - 1e-6 &&
		maxY >= view.maxY - 1e-6
	);
};

export const isInSight = (run: IRun, reach: number, view: IBounds) => {
	const { minX, minY, maxX, maxY } = boundsOfRun(run);

	return (
		maxX + reach > view.minX &&
		maxY + reach > view.minY &&
		minX - reach < view.maxX &&
		minY - reach < view.maxY
	);
};

export const isSolidLook = ({ look, isArea, opacity, clips }: IDrawn) =>
	isArea && opacity === 1 && clips.length === 0 && /^#(...|......)$/.test(look.get("fill") ?? "");

export const drawnOf = (
	list: IDisplayList,
	folded: ReadonlySet<string>,
	view: IBounds,
	references: References,
) => {
	const drawn: IDrawn[] = [];
	const groups: Omit<IDrawGroup, "shapeId">[] & { shapeId?: string }[] = [
		{ opacity: 1, blend: "normal", glow: null, items: list.backdrop },
		...list.groups,
	];

	for (const group of groups) {
		if (group.glow || group.blend !== "normal" || group.layers?.length) {
			throw new NotCompactError("glow, blend or group");
		}

		const clips = (group.clips ?? [])
			.map((clip) => runsOf(clip, IDENTITY))
			// A mask that covers it all hides nothing.
			.filter((runs) => !(runs.length === 1 && isRectOver(runs[0], view)))
			.map((runs) => {
				const data = pathDataOf(turnedAlike(runs), 2);

				return references.add((id) => `<clipPath id='${id}'><path d='${data}'/></clipPath>`);
			});
		const canJoin = group.opacity === 1 && !folded.has(group.shapeId ?? "");
		const byLook = new Map<string, IDrawn>();
		const put = (
			paint: TResolvedPaint,
			one: Omit<IDrawn, "opacity" | "clips" | "runs">,
			all: IRun[],
		) => {
			const runs = all.filter((run) => isInSight(run, one.reach, view));

			if (runs.length === 0) {
				return;
			}

			const key = JSON.stringify([...one.look, one.isArea]);
			const known = byLook.get(key);

			if (known) {
				known.runs.push(...runs);

				return;
			}

			const added = { ...one, runs, opacity: group.opacity, clips };
			drawn.push(added);

			if (canJoin && !isSeeThrough(paint)) {
				byLook.set(key, added);
			}
		};

		for (const { path, matrix, fill, stroke, clip } of group.items) {
			if (clip || (stroke && !isEven(matrix))) {
				throw new NotCompactError("pieces");
			}

			const runs = runsOf(path, matrix);

			if (fill && runs.some((run) => isInSight(run, 0, view))) {
				// Things that can be seen through are never joined, so each keeps its own box.
				const isAlone = runs.length === 1 && isSeeThrough(fill.paint);
				const around = isAlone ? boundsOfRun(runs[0]) : undefined;
				const look = new Map([["fill", paintOf(fill.paint, matrix, references, around)]]);
				const isArea = !fill.isNonzero && !runs.some(isFolded);

				if (!isArea && !fill.isNonzero) {
					look.set("fill-rule", "evenodd");
				}

				const hasSeam = fill.hasSeam && !stroke && !isSeeThrough(fill.paint);
				// Turned as they lie among all its outlines, in sight or not.
				put(fill.paint, { look, isArea, hasSeam, reach: 0 }, isArea ? turnedAlike(runs) : runs);
			}

			if (stroke) {
				const look = new Map([["fill", "none"], ...strokeLook(stroke, matrix, references)]);
				const reach = stroke.width * scaleOf(matrix) * (stroke.join === "miter" ? 5 : 0.75);
				put(stroke.paint, { look, isArea: false, hasSeam: false, reach }, runs);
			}
		}
	}

	return drawn;
};

const areaOf = (spots: TVec[]) =>
	Math.abs(
		spots.reduce((sum, [x, y], i) => {
			const [nextX, nextY] = spots[(i + 1) % spots.length];

			return sum + x * nextY - nextX * y;
		}, 0),
	) / 2;

/** The looks that lie side by side over the whole of it and leave nothing between them. */
export const tiledBy = (drawn: IDrawn[], view: IBounds) => {
	const whole = (view.maxX - view.minX) * (view.maxY - view.minY);
	let covered = 0;

	for (let at = 0; at < drawn.length && covered < whole * 1.001; at++) {
		const { runs, hasSeam } = drawn[at];

		if (
			!hasSeam ||
			!isSolidLook(drawn[at]) ||
			runs.some(({ sides }) => sides.some((side) => side.handles))
		) {
			return 0;
		}

		covered += runs.reduce((sum, run) => sum + areaOf(cutToBox(run, view)), 0);

		if (Math.abs(covered - whole) < whole * 1e-4) {
			return at + 1;
		}
	}

	return 0;
};

export const withSeams = (drawn: IDrawn[]) => {
	const looksOf = new Map<string, Set<number>>();
	const keyOf = ({ from, to }: ISide) => [placeKey(from), placeKey(to)].sort().join();
	drawn.forEach(({ runs, hasSeam }, at) => {
		for (const side of hasSeam ? runs.flatMap(({ sides }) => sides) : []) {
			const key = keyOf(side);
			looksOf.set(key, (looksOf.get(key) ?? new Set()).add(at));
		}
	});
	const lower = new Set(
		[...looksOf.values()].flatMap((looks) => [...looks].sort((a, b) => a - b).slice(0, -1)),
	);

	return drawn.map((one, at) =>
		lower.has(at)
			? {
					...one,
					look: new Map([
						...one.look,
						["stroke", one.look.get("fill") ?? ""],
						["stroke-width", ".4"],
						["stroke-linejoin", "round"],
					]),
				}
			: one,
	);
};

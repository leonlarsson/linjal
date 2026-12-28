import { sceneOf } from "#/doc/display/scene";
import { stampSourceOf, stampsOf } from "#/doc/display/stamps";
import { groupsForCopies, tracksForCopiedGroups, wholeGroupOf } from "#/doc/groups";
import { newId } from "#/doc/ids";
import { ellipseShape, polylineShape } from "#/doc/makers";
import type { TGroup } from "#/doc/schema";
import type { TTrack } from "#/doc/schema/animation";
import { StampsSchema, type TShape } from "#/doc/schema/shape";
import { degToRad, radToDeg, type TVec } from "#/lib/math";

import { gizmoOf } from "../canvas/gizmo";
import { editor, NO_SELECTION, selectedShapes } from "../store/store";

import { copiesWithTracks } from "./clipboard";
import { groupOfSelection } from "./groups";

export interface IRepeatOptions {
	/** Round a point, each copy a step further round; or in a row, each a step further along. */
	arrangement: "around" | "row";
	/** How many there are in the end, what's selected included. */
	totalCount: number;
	/** The point copies go round. */
	center: TVec;
	/** Copies are turned as they go round, so each faces the center as the first does. */
	turnsCopies: boolean;
	/** From one to the next, in a row. */
	step: TVec;
	/** The copies stay linked to what they're copied from: change one, change all. */
	linksCopies: boolean;
}

/**
 * A repeat that stays live: what's selected becomes the shape stamped along a circle round the
 * center (or a line along the row), so the count, spacing and turn stay settings to change after.
 * The original is hidden, as stamps still show a hidden shape, and the first stamp sits where it
 * was. The circle or line is selected. One undo step.
 */
export const repeatLive = (options: Omit<IRepeatOptions, "linksCopies">) => {
	const state = editor();
	const picked = selectedShapes(state).filter((shape) => !shape.isLocked);
	const totalCount = Math.max(2, Math.min(Math.round(options.totalCount), 64));

	if (picked.length === 0 || state.selection.editingId) {
		return;
	}

	// One thing to stamp: the shape, the group selected whole, or a new group of what's selected.
	const sourceId =
		picked.length === 1
			? picked[0].id
			: (wholeGroupOf(state.doc, picked)?.id ?? groupOfSelection({ name: "Repeated" }));

	if (!sourceId) {
		return;
	}

	const key = `repeat-live-${newId()}`;
	const source = stampSourceOf(sceneOf(editor().doc, state.time), sourceId);

	if (!source) {
		return;
	}

	const [ax, ay] = source.anchor;
	const stamps = {
		...StampsSchema.parse({}),
		enabled: true,
		sourceId,
		spread: "byCount" as const,
		count: totalCount,
	};
	let line: TShape;

	if (options.arrangement === "around") {
		const [cx, cy] = options.center;
		const radius = Math.max(Math.hypot(ax - cx, ay - cy), 0.5);
		const angle = Math.atan2(ay - cy, ax - cx);
		// A circle that starts where the original is, going round as the repeat does.
		line = ellipseShape(cx, cy, radius, radius, { name: "Repeat" });
		line.transform.rotation = radToDeg(angle);
		line.stamps = { ...stamps, turnsWithLine: options.turnsCopies };
	} else {
		const [sx, sy] = options.step;
		const last = totalCount - 1;
		line = polylineShape(
			[
				[ax, ay],
				[ax + sx * last, ay + sy * last],
			],
			false,
			{ name: "Repeat" },
		);
		line.stamps = { ...stamps, turnsWithLine: false };
	}

	line.stroke = { ...line.stroke, enabled: false };
	const members = new Set(source.members.map((member) => member.base.id));
	editor().commit(
		(doc) => {
			for (const shape of doc.shapes) {
				if (members.has(shape.id)) {
					shape.isHidden = true;
				}
			}

			// Over the original, so it's what a click there takes.
			const top = Math.max(
				...doc.shapes.flatMap((shape, at) => (members.has(shape.id) ? [at] : [])),
			);
			doc.shapes.splice(top + 1, 0, line);
		},
		{ coalesce: key },
	);

	// Turned so the first stamp is the original exactly, however the circle runs.
	if (line.stamps.turnsWithLine) {
		const after = editor();
		const scene = sceneOf(after.doc, after.time);
		const posed = scene.byId.get(line.id);
		const [first] = (posed && stampsOf(scene, posed)?.placements) || [];

		if (first) {
			const off = radToDeg(Math.atan2(first[1], first[0]));
			after.commit(
				(doc) => {
					const made = doc.shapes.find((shape) => shape.id === line.id);

					if (made) {
						made.stamps.turn = Math.round(-off * 1000) / 1000;
					}
				},
				{ coalesce: key },
			);
		}
	}

	editor().endCoalescing();
	editor().select({ ...NO_SELECTION, shapeIds: [line.id] });
};

/** Where a point of the page is for copy `index` of `options.totalCount`. */
const placer = (options: IRepeatOptions, index: number) => {
	if (options.arrangement === "row") {
		return {
			turn: 0,
			move: (spot: TVec): TVec => [
				spot[0] + options.step[0] * index,
				spot[1] + options.step[1] * index,
			],
		};
	}

	const turn = (360 / options.totalCount) * index;
	const cos = Math.cos(degToRad(turn));
	const sin = Math.sin(degToRad(turn));
	const [cx, cy] = options.center;

	return {
		turn: options.turnsCopies ? turn : 0,
		move: ([x, y]: TVec): TVec => [
			cx + (x - cx) * cos - (y - cy) * sin,
			cy + (x - cx) * sin + (y - cy) * cos,
		],
	};
};

/** The box around what's selected, once per copy that would be made: shown while the dialog is open. */
export const repeatPreview = (options: IRepeatOptions): [TVec, TVec][] => {
	const box = gizmoOf(editor())?.bounds;

	if (!box || options.totalCount < 2) {
		return [];
	}

	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const corners: TVec[] = [
		[box.minX, box.minY],
		[box.maxX, box.minY],
		[box.maxX, box.maxY],
		[box.minX, box.maxY],
	];
	const outlines: TVec[][] = [];

	for (let index = 1; index < options.totalCount; index++) {
		const { move, turn } = placer(options, index);

		if (options.arrangement === "around" && turn === 0) {
			// Carried round without turning: the box keeps its own way up.
			const [mx, my] = move(middle);
			outlines.push(corners.map(([x, y]) => [x - middle[0] + mx, y - middle[1] + my]));
		} else {
			outlines.push(corners.map(move));
		}
	}

	// As the sides of each box, which is what the overlay draws.
	return outlines.flatMap((outline) =>
		outline.map((corner, i): [TVec, TVec] => [corner, outline[(i + 1) % outline.length]]),
	);
};

/**
 * Makes copies of what's selected, arranged round a point or in a row, with their groups and
 * keyframes, as one undo step. Everything ends up selected, the original included.
 */
export const repeatSelection = (options: IRepeatOptions) => {
	const state = editor();
	const originals = selectedShapes(state).filter((shape) => !shape.isLocked);
	const totalCount = Math.max(2, Math.min(Math.round(options.totalCount), 64));

	if (originals.length === 0 || state.selection.editingId) {
		return;
	}

	// A shape that's linked to nothing yet starts a link of its own.
	const links = new Map(originals.map((shape) => [shape.id, shape.linkId ?? newId()]));
	const shapes: TShape[] = [];
	const groups: TGroup[] = [];
	const tracks: TTrack[] = [];

	for (let index = 1; index < totalCount; index++) {
		const { move, turn } = placer({ ...options, totalCount }, index);
		const { copies, copiedTracks } = copiesWithTracks(originals, state.doc.animation.tracks, 0);
		copies.forEach((copy, at) => {
			const from = originals[at];
			copy.name = from.name;
			copy.linkId = options.linksCopies ? (links.get(from.id) ?? null) : null;
			// A shape turns and resizes around its origin: that's the point that's carried.
			const before: TVec = [from.origin[0] + from.transform.x, from.origin[1] + from.transform.y];
			const after = move(before);
			const by: TVec = [after[0] - before[0], after[1] - before[1]];
			copy.transform.x += by[0];
			copy.transform.y += by[1];
			copy.transform.rotation += turn;

			// Its keyframes of place and turn go with it.
			for (const track of copiedTracks) {
				if (track.shapeId !== copy.id) {
					continue;
				}

				const shift =
					track.property === "transform.x"
						? by[0]
						: track.property === "transform.y"
							? by[1]
							: track.property === "transform.rotation"
								? turn
								: 0;

				if (shift !== 0) {
					for (const key of track.keys) {
						if (typeof key.value === "number") {
							key.value += shift;
						}
					}
				}
			}
		});
		const made = groupsForCopies(state.doc, originals, copies);
		tracks.push(
			...copiedTracks,
			...tracksForCopiedGroups(state.doc.animation.tracks, copies, made),
		);
		groups.push(...made.map((group) => ({ ...group, name: group.name.replace(/ copy$/, "") })));
		shapes.push(...copies);
	}

	state.commit((doc) => {
		if (options.linksCopies) {
			for (const shape of doc.shapes) {
				shape.linkId = links.get(shape.id) ?? shape.linkId;
			}
		}

		doc.groups.push(...groups);
		doc.shapes.push(...shapes);
		doc.animation.tracks.push(...tracks);
	});
	state.select({
		...NO_SELECTION,
		shapeIds: [...originals.map((shape) => shape.id), ...shapes.map((shape) => shape.id)],
	});
};

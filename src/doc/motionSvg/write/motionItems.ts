import { MITER_LIMIT } from "#/doc/display/drawList";
import { conicWedges } from "#/doc/look/paint/conic";
import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { toHex } from "#/lib/color";
import { type TVec } from "#/lib/math";

import { bothMoves, fromFirst, mostScaleOf, moveOfPath } from "../moves";
import { type INode, node, saidOnce } from "../nodes";
import { hasRows, hasSeam, type ISlot, PathTrack, Rows, type TNumbers } from "../tracks";

import { MotionPaths } from "./motionPaths";
import { FITTED } from "./precision";
import {
	colorRowOf,
	columnsOf,
	finished,
	IDENTITY_ROW,
	type IUnit,
	inFrame,
	matrixText,
	placesOf,
	SEAM,
	stillTrack,
	type TWork,
	widened,
} from "./written";

/** One thing drawn: its outline, what fills it and its strokes. */
export class MotionItems extends MotionPaths {
	protected unitOf(slot: ISlot, frame: Rows | null, isAsked: Uint8Array): IUnit {
		const isSeen = slot.shown.asked(this.moments);
		const isUnseen = this.sightOf(isSeen, slot.from);
		const page = frame ? inFrame(slot.matrix, frame, slot.from) : slot.matrix;
		let growth = 0;

		for (let at = 0; at < page.stored; at++) {
			if (!isUnseen(at) || page.isStill) {
				growth = Math.max(growth, mostScaleOf(page.row(at)));
			}
		}

		const tolerance = this.tolerance / Math.max(growth, 1e-3);
		// A path whose points all go the same way is one that's moved, and says no more than that.
		const [run] = slot.path.runs;
		const { fill, stroke } = slot.item;
		const isPlain = !slot.clip && (!fill || fill.paint.kind === "solid");
		const geometry =
			slot.path.runs.length === 1 && !run.rows.isStill && isPlain
				? moveOfPath(run, tolerance * FITTED, !!stroke, isUnseen)
				: null;
		const whole = bothMoves(page, geometry);
		const move = whole.isStill ? null : fromFirst(whole);
		const hasMove = whole.isStill || move !== null;
		const path = geometry && hasMove ? stillTrack(slot.path) : slot.path;
		const still = hasMove ? page.row(0).slice() : null;
		const places = placesOf(path, still ?? IDENTITY_ROW, isUnseen);
		const reach = (slot.line?.row(0)[0] ?? 0) / 2;

		return {
			move,
			from: slot.from,
			places: reach > 0 ? widened(places, reach * growth) : places,
			isSeen,
			staysOut: false,
			build: () =>
				this.drawnSlot(slot, path, still ?? page, places, tolerance, isUnseen, (holder) =>
					this.putPresence(holder, isSeen, isAsked),
				),
		};
	}

	protected *drawnSlot(
		slot: ISlot,
		path: PathTrack,
		where: TNumbers | Rows,
		places: TVec[],
		tolerance: number,
		isUnseen: (at: number) => boolean,
		hideUnseen: (holder: INode) => void,
	): TWork<INode[]> {
		yield;
		this.builtCount++;
		const drawn = yield* this.itemNodes(slot, path, tolerance, isUnseen);
		const [only] = drawn;
		const holder = drawn.length === 1 ? only : node("g", [], drawn);
		hideUnseen(holder);

		if (!(where instanceof Rows)) {
			const text = matrixText(where, this.tolerance, places);

			if (text) {
				holder.attributes.set("transform", text);
			}

			return [holder];
		}

		// It starts out with no size at all: from its own space to the page at every moment.
		const own = placesOf(path, IDENTITY_ROW, isUnseen);

		return yield* this.moved(where, slot.from, own, isUnseen, [holder]);
	}

	protected *itemNodes(
		slot: ISlot,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	): TWork<INode[]> {
		const { fill, stroke } = slot.item;

		if (fill?.paint.kind === "conic" && !stroke && slot.fill) {
			return this.wedges(slot, fill.paint, track, tolerance, isUnseen);
		}

		const { drawn, size } = yield* this.drawnPath(slot, track, tolerance, isUnseen);

		if (fill && slot.fill) {
			if (size) {
				this.putPaint(drawn, "stroke", fill.paint, slot.fill, slot, tolerance, isUnseen);
				this.putNumber(drawn, "stroke-width", size, slot.from, tolerance, isUnseen, "1");
			} else if (hasSeam(slot.item)) {
				// A hairline of the fill's own color closes the gaps between surfaces that share an edge.
				// Both are the color the path says, once.
				this.putColor(drawn, "color", "opacity", slot.fill, slot.from, [0, 1, 2, 3], isUnseen);

				for (const [name, value] of SEAM) {
					drawn.attributes.set(name, value);
				}
			} else {
				this.putPaint(drawn, "fill", fill.paint, slot.fill, slot, tolerance, isUnseen);
			}

			if (fill.isNonzero && !size) {
				drawn.attributes.set("fill-rule", "nonzero");
			}
		} else {
			drawn.attributes.set("fill", "none");
		}

		if (stroke && slot.stroke && slot.line) {
			this.putPaint(drawn, "stroke", stroke.paint, slot.stroke, slot, tolerance, isUnseen);

			if (drawn.tag === "g") {
				fadeAsOne(drawn);
			}

			this.putNumber(
				drawn,
				"stroke-width",
				columnsOf(slot.line, [0]),
				slot.from,
				tolerance,
				isUnseen,
				"1",
			);

			if (stroke.cap !== "butt") {
				drawn.attributes.set("stroke-linecap", stroke.cap);
			}

			if (stroke.join === "miter") {
				drawn.attributes.set("stroke-miterlimit", String(MITER_LIMIT));
			} else {
				drawn.attributes.set("stroke-linejoin", stroke.join);
			}

			if (stroke.dash) {
				this.putDash(drawn, slot, slot.line, tolerance, isUnseen);
			}

			if (hasRows(slot.item)) {
				drawn.attributes.set("shape-rendering", "crispEdges");
			}
		}

		if (slot.clip) {
			drawn.attributes.set("clip-path", `url(#${this.clipIdOf(slot.clip, tolerance, isUnseen)})`);
		}

		return [drawn];
	}

	protected wedges(
		slot: ISlot,
		paint: Extract<TResolvedPaint, { kind: "conic" }>,
		track: PathTrack,
		tolerance: number,
		isUnseen: (at: number) => boolean,
	): INode[] {
		const rows = slot.fill as Rows;
		const slots: ISlot[] = [];

		for (let at = 0; at < rows.stored; at++) {
			const row = rows.row(at);
			const stops = paint.stops.map((_, i) => {
				const [offset, r, g, b, a] = row.subarray(4 + i * 5, 9 + i * 5);

				return { offset, color: toHex({ r, g, b, a }) };
			});
			const [cx, cy, angle, far] = row;
			conicWedges({ kind: "conic", cx, cy, angle, far, stops }).forEach((wedge, i) => {
				slots[i] ??= {
					...slot,
					look: "s",
					item: {
						path: wedge.path,
						matrix: [1, 0, 0, 1, 0, 0],
						fill: { paint: { kind: "solid", color: wedge.color }, hasSeam: false },
					},
					path: new PathTrack(slot.from),
					clip: null,
					matrix: new Rows(6),
					fill: new Rows(4),
					stroke: null,
					line: null,
				};
				const one = slots[i];
				one.path.putPath(wedge.path, slot.from + at);
				one.matrix.push(IDENTITY_ROW);
				one.fill?.push(colorRowOf(wedge.color));
			});
		}

		for (const one of slots) {
			one.path.end(this.moments);
			one.matrix.holdTo(rows.count);
			one.fill?.holdTo(rows.count);
		}

		const isAsked = slot.shown.asked(this.moments);
		const inside = finished(
			this.allMoved(this.runsOf(slots.map((one) => this.unitOf(one, null, isAsked)))),
		);
		const clipped = node(
			"g",
			[
				["clip-path", `url(#${this.clipIdOf(track, tolerance, isUnseen)})`],
				["shape-rendering", "crispEdges"],
			],
			saidOnce(inside),
		);

		return slot.clip
			? [
					node(
						"g",
						[["clip-path", `url(#${this.clipIdOf(slot.clip, tolerance, isUnseen)})`]],
						[clipped],
					),
				]
			: [clipped];
	}
}

/** Lines that are see-through, see-through as a group: where two cross, it shows no more. */
const fadeAsOne = (group: INode) => {
	const share = group.attributes.get("stroke-opacity");

	if (share !== undefined) {
		group.attributes.delete("stroke-opacity");
		group.attributes.set("opacity", share);
	}

	group.motions = group.motions.map((motion) =>
		motion.replace('attributeName="stroke-opacity"', 'attributeName="opacity"'),
	);
};

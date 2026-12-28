import { BLEND_CSS } from "#/doc/svg/svg";
import { type TVec } from "#/lib/math";
import { escapeText } from "#/lib/words";

import { numberOf } from "../svg/compact/shortPaths";

import { moveOfPath } from "./moves";
import {
	drawnOnce,
	filteredWhole,
	type INode,
	isMoving,
	movingOnes,
	node,
	nodeText,
	saidOnce,
} from "./nodes";
import { type IGroupTrack, type ILayerTrack, Rows } from "./tracks";
import { WholeCells } from "./wholeCells";
import { MotionItems } from "./write/motionItems";
import { SHARE_TOLERANCE } from "./write/precision";
import {
	columnsOf,
	everyRow,
	type IUnit,
	largestOf,
	matrixText,
	stillTrack,
	type TWork,
} from "./write/written";

export class MotionWriter extends MotionItems {
	*write(): Generator<number, string> {
		const n = (value: number) => numberOf(value, 3);
		const { width, height } = this.follower;
		const { groups } = this.follower;

		for (const group of groups) {
			if (group.frame) {
				const cells = new WholeCells(group, group.frame, this.moments).draw(width, height);

				while (!cells.next().done) {
					yield 0;
				}
			}
		}

		const units: IUnit[] = [];
		const parts = this.partsOf(groups, 0);
		const count = Math.max(
			groups.reduce((sum, group) => sum + group.slots.length, 0),
			1,
		);
		let read = 0;

		for (const part of parts) {
			units.push(...part.make());
			read += part.count;
			yield (read / count) * 0.3;
		}

		const work = this.allMoved(this.runsOf(units));
		let step = work.next();

		while (!step.done) {
			yield 0.3 + Math.min(this.builtCount / count, 1) * 0.7;
			step = work.next();
		}

		const body = step.value;
		const artboard = this.define(
			node("clipPath", [], [node("path", [["d", `M0 0h${n(width)}v${n(height)}H0z`]])]),
		);
		const drawn = [node("g", [["clip-path", `url(#${artboard})`]], saidOnce(body))];
		const definitions = [...this.definitions.values()].map((one) => one.node);
		filteredWhole([...definitions, ...drawn], this.timing, movingOnes(definitions));
		definitions.unshift(...drawnOnce([...definitions, ...drawn], () => this.nextId()));
		const scale = this.options.scale ?? 1;
		const { title } = this.options;

		return [
			`<svg xmlns="http://www.w3.org/2000/svg" width="${n(width * scale)}" height="${n(height * scale)}" viewBox="0 0 ${n(width)} ${n(height)}" fill-rule="evenodd" clip-rule="evenodd">`,
			title ? `<title>${escapeText(title)}</title>` : "",
			definitions.length > 0 ? `<defs>${definitions.map(nodeText).join("")}</defs>` : "",
			...drawn.map(nodeText),
			"</svg>",
		].join("");
	}

	protected partsOf(groups: IGroupTrack[], depth: number) {
		const parts: { count: number; make: () => IUnit[] }[] = [];

		for (let at = 0; at < groups.length; ) {
			const id = groups[at].layerIds[depth];

			if (id === undefined) {
				const group = groups[at];
				parts.push({ count: group.slots.length, make: () => this.unitsOfGroup(group) });
				at++;
				continue;
			}

			let end = at + 1;

			while (end < groups.length && groups[end].layerIds[depth] === id) {
				end++;
			}

			const within = groups.slice(at, end);
			const count = within.reduce((sum, group) => sum + group.slots.length, 0);
			parts.push({ count, make: () => [this.unitOfLayer(id, within, depth)] });
			at = end;
		}

		return parts;
	}

	protected unitOfLayer(id: string, groups: IGroupTrack[], depth: number): IUnit {
		const layer = this.follower.layers.get(id);
		const units = this.partsOf(groups, depth + 1).flatMap((part) => part.make());
		const isSeen = new Uint8Array(this.moments);

		for (const group of groups) {
			group.shown.asked(this.moments).forEach((one, at) => {
				isSeen[at] |= one;
			});
		}

		const opacity = new Rows(1);

		for (let at = 0; at < this.moments; at++) {
			// Nothing of it is drawn when it has faded out, and nothing is said of it when it's whole.
			opacity.push([layer?.opacity[at] ?? (isSeen[at] ? 1 : 0)]);
		}

		const runs = this.runsOf(units);
		const staysPut =
			layer !== undefined &&
			(layer.blend !== "normal" ||
				layer.clips.length > 0 ||
				layer.prints.length > 0 ||
				!everyRow(layer.blur, (row) => row[0] === 0));
		const isOne = runs.length === 1 && !staysPut && runs[0].every((unit) => !unit.staysOut);

		return {
			move: isOne ? runs[0][0].move : null,
			from: isOne ? runs[0][0].from : 0,
			places: units.flatMap((unit) => unit.places),
			isSeen,
			staysOut: staysPut,
			build: () => this.drawnLayer(runs, isOne, opacity, isSeen, staysPut ? layer : null),
		};
	}

	protected *drawnLayer(
		runs: IUnit[][],
		isOne: boolean,
		opacity: Rows,
		isSeen: Uint8Array,
		/** What's done to it as one, where that's more than fading. */
		layer: ILayerTrack | null,
	): TWork<INode[]> {
		const inside = saidOnce(yield* isOne ? this.allBuilt(runs[0]) : this.allMoved(runs));
		const held = (what: INode[]) => {
			const holder = node("g", [], what);
			this.putNumber(holder, "opacity", opacity, 0, SHARE_TOLERANCE, () => false, "1");

			return holder;
		};

		if (!layer) {
			return [held(inside)];
		}

		const { from, blend, blur, clips, prints } = layer;
		const isUnseen = this.sightOf(isSeen, from);
		// Its clip is on the very group that blends: one around it would leave nothing to blend with.
		const [cut, ...cuts] = clips.map(
			(clip) => `url(#${this.clipIdOf(clip, this.tolerance, isUnseen)})`,
		);
		const drawn = (what: INode[]) => {
			const holder = held(
				cuts.reduce((within, by) => [node("g", [["clip-path", by]], within)], what),
			);

			if (blend !== "normal") {
				// A group that blends is kept apart from the page first, so only the whole of it does.
				holder.attributes.set("style", `mix-blend-mode:${BLEND_CSS[blend]};isolation:isolate`);
			}

			if (!everyRow(blur, (row) => row[0] === 0)) {
				holder.attributes.set("filter", `url(#${this.blurId(blur, from, isUnseen)})`);
			}

			if (cut) {
				holder.attributes.set("clip-path", cut);
			}

			return holder;
		};

		if (prints.length === 0) {
			return [drawn(inside)];
		}

		const moving = movingOnes([...this.definitions.values()].map((one) => one.node));
		const picture = inside.some((one) => isMoving(one, moving))
			? null
			: this.define(node("g", [], inside));
		const { width, height } = this.follower;
		const corners: TVec[] = [
			[0, 0],
			[width, 0],
			[width, height],
			[0, height],
		];
		const all: INode[] = [];

		for (const { matrix, curves } of prints) {
			// The filter isn't on what refers to the picture: moved by itself, that stops at a moment in Safari.
			const print = node(
				"g",
				[["filter", `url(#${this.curvesId(curves, from, isUnseen)})`]],
				picture ? [node("use", [["href", `#${picture}`]])] : structuredClone(inside),
			);

			if (matrix.isStill) {
				const place = matrixText(matrix.row(0), this.tolerance, corners);

				if (place) {
					print.attributes.set("transform", place);
				}
			}

			all.push(
				drawn(
					matrix.isStill ? [print] : yield* this.moved(matrix, from, corners, isUnseen, [print]),
				),
			);
		}

		return all;
	}

	protected curvesId(curves: Rows[], from: number, isUnseen: (at: number) => boolean) {
		const { width, height } = this.follower;
		const channels = curves.map((rows, i) => {
			const { first, motion } = this.fitted(
				'animate attributeName="tableValues"',
				rows,
				from,
				SHARE_TOLERANCE,
				isUnseen,
				(all) => all.map((row) => Array.from(row, (value) => numberOf(value, 3)).join(" ")),
			);

			return node(
				`feFunc${"RGB"[i]}`,
				[
					["type", "table"],
					["tableValues", first],
				],
				[],
				motion ? [motion] : [],
			);
		});

		return this.filterId(Math.max(width, height) * 0.1, [
			node("feComponentTransfer", [], channels),
		]);
	}

	/** A shape: its items as they are where nothing's done to it as a whole, else a group round them. */
	protected unitsOfGroup(group: IGroupTrack): IUnit[] {
		const isSeen = group.shown.asked(this.moments);
		const isUnseen = this.sightOf(isSeen, group.from);
		const always = new Uint8Array(this.moments).fill(1);
		const isWhole = group.opacity.isStill && group.opacity.row(0)[0] >= 1;

		if (isWhole && !group.glow && group.blend === "normal" && group.clips.length === 0) {
			return group.slots.map((slot) => this.unitOf(slot, null, always));
		}

		// What a mask cuts off moves with the mask, where the mask keeps its shape.
		const [clip] = group.clips;
		const clipMove =
			clip && clip.runs.length === 1 && !clip.runs[0].rows.isStill && !group.glow
				? moveOfPath(clip.runs[0], this.tolerance * 0.3, false, isUnseen)
				: null;
		const frame =
			clipMove && group.clips.every((one) => one === clip) && group.blend === "normal"
				? clipMove
				: null;
		const units = group.slots.map((slot) => this.unitOf(slot, frame, isSeen));
		const runs = this.runsOf(units);
		const isOne = runs.length === 1 && !group.glow && group.clips.length === 0;
		const isAlone = group.blend !== "normal";

		return [
			{
				move: frame ?? (isOne && !isAlone ? runs[0][0].move : null),
				from: isOne ? runs[0][0].from : group.from,
				places: units.flatMap((unit) => unit.places),
				isSeen,
				staysOut: isAlone,
				build: () => this.drawnGroup(group, runs, isOne && !isAlone, frame !== null, isSeen),
			},
		];
	}

	protected *drawnGroup(
		group: IGroupTrack,
		runs: IUnit[][],
		isOne: boolean,
		/** So do its masks. */
		isFramed: boolean,
		isSeen: Uint8Array,
	): TWork<INode[]> {
		const isUnseen = this.sightOf(isSeen, group.from);
		const inside = yield* isOne ? this.allBuilt(runs[0]) : this.allMoved(runs);
		let holder = node("g", [], saidOnce(inside));
		this.putFade(holder, group, isSeen);

		if (group.glow) {
			holder.attributes.set("filter", `url(#${this.glowId(group, group.glow, isUnseen)})`);
		}

		// Masks go around the whole of it, so its glow is cut off with it.
		for (const one of new Set(group.clips)) {
			const track = isFramed ? stillTrack(one) : one;
			const id = this.clipIdOf(track, this.tolerance, isUnseen);
			holder = node("g", [["clip-path", `url(#${id})`]], [holder]);
		}

		// The outermost blends: a mask around it would leave it nothing to blend with.
		if (group.blend !== "normal") {
			holder.attributes.set("style", `mix-blend-mode:${BLEND_CSS[group.blend]}`);
		}

		return [holder];
	}

	/** How much of a shape shows. One that fades out altogether isn't drawn at all then. */
	protected putFade(onto: INode, group: IGroupTrack, isSeen: Uint8Array) {
		if (group.glow) {
			this.putPresence(onto, isSeen);

			return;
		}

		if (group.opacity.isStill) {
			this.putNumber(onto, "opacity", group.opacity, group.from, SHARE_TOLERANCE, () => false, "1");
			this.putPresence(onto, isSeen);

			return;
		}

		const opacity = new Rows(1);

		for (let at = 0; at < this.moments; at++) {
			opacity.push([isSeen[at] ? group.opacity.row(at - group.from)[0] : 0]);
		}

		this.putNumber(onto, "opacity", opacity, 0, SHARE_TOLERANCE, () => false, "1");
	}

	/**
	 * A glow as the canvas draws it.
	 * As many times over as it's strong, then the shape over it, each as see-through as the shape.
	 * Fading the two as one would show less of both.
	 */
	protected glowId(group: IGroupTrack, glow: Rows, isUnseen: (at: number) => boolean) {
		const { from, opacity } = group;
		const { blur, widest } = this.blurOf(columnsOf(glow, [4]), from, isUnseen);
		blur.attributes = new Map([["in", "SourceGraphic"], ...blur.attributes, ["result", "blur"]]);
		const pieces = [blur];

		if (group.hasGlowColor) {
			const flood = node("feFlood");
			this.putColor(flood, "flood-color", "flood-opacity", glow, from, [0, 1, 2, 3], isUnseen);
			pieces.push(
				flood,
				node("feComposite", [
					["in2", "blur"],
					["operator", "in"],
					["result", "blur"],
				]),
			);
		}

		const merged: string[] = [];
		const addFaded = (source: string, name: string, shares: Rows) => {
			const share = node("feFuncA", [["type", "linear"]]);
			this.putNumber(share, "slope", shares, from, SHARE_TOLERANCE, isUnseen);
			const faded: [string, string][] = [
				["in", source],
				["result", name],
			];
			pieces.push(node("feComponentTransfer", faded, [share]));
			merged.push(name);
		};
		const stored = Math.max(glow.stored, opacity.stored);
		const partOf = (nth: number) => {
			const shares = new Rows(1);

			for (let at = 0; at < stored; at++) {
				const whole = glow.row(at)[5] * opacity.row(at)[0];
				shares.push([Math.min(Math.max(whole - nth, 0), 1)]);
			}

			shares.holdTo(glow.count);

			return shares;
		};

		for (let nth = 0; ; nth++) {
			const shares = partOf(nth);

			if (largestOf(shares) <= LEAST_GLOW) {
				break;
			}

			addFaded("blur", `glow${nth}`, shares);
		}

		if (everyRow(opacity, (row) => row[0] >= 1)) {
			merged.push("SourceGraphic");
		} else {
			addFaded("SourceGraphic", "own", opacity);
		}

		const names = merged.map((name) => node("feMergeNode", [["in", name]]));

		return this.filterId(widest * 3, [...pieces, node("feMerge", [], names)]);
	}
}

/** So little of a glow isn't seen. */
const LEAST_GLOW = 0.01;

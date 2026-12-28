import { parseColor } from "#/lib/color";
import {
	applyMatrix,
	distance,
	IDENTITY,
	invert,
	multiply,
	scaleOf,
	type TMatrix,
} from "#/lib/math";

import {
	type IDisplayList,
	type IDrawGroup,
	type IDrawItem,
	type IDrawLayer,
} from "../display/drawList";
import { type TPath } from "../geometry/path";

import { withPlainGradients } from "./gradients";
import {
	canGoTogether,
	colorOfItem,
	colorOfSlot,
	doesMore,
	type ITold,
	isOtherColor,
	longestRise,
	mergedInOrder,
	middleOf,
	once,
	pairedUp,
	placeOfSlot,
	pointsOnPage,
} from "./pairing";
import {
	type IGroupTrack,
	type ILayerTrack,
	type IShot,
	type ISlot,
	isSameShot,
	lineRow,
	lookOf,
	PathTrack,
	Presence,
	paintRow,
	Rows,
	shotOf,
	sizeBySize,
} from "./tracks";
import { cornersOf, isOneCell, STRAIGHT, WholeMove } from "./wholeMove";

/** What the display list calls a rider's trail, after the rider. */
const TRAIL_ENDING = ":trail";

/** Everything drawn, followed through every moment it's given. */
export class Follower {
	/** When each moment is, from 0 to 1. */
	readonly times: number[] = [];
	/** Which of the moments are frames, for what can only be drawn a frame at a time. */
	readonly isFrame: boolean[] = [];
	groups: IGroupTrack[] = [];
	readonly layers = new Map<string, ILayerTrack>();
	width = 0;
	height = 0;
	private shots = new Map<TPath, IShot>();
	/** Where new tracks of paths begin, by the path, so that what's drawn alike shares one. */
	private newTracks = new Map<IShot, PathTrack>();

	add(list: IDisplayList, time: number, isFrame: boolean) {
		const at = this.times.length;
		this.times.push(time);
		this.isFrame.push(isFrame);
		this.width = list.width;
		this.height = list.height;
		this.shots = new Map();
		this.newTracks = new Map();
		const drawn: IDrawGroup[] =
			list.backdrop.length > 0
				? [
						{ shapeId: ":ground", opacity: 1, blend: "normal", glow: null, items: list.backdrop },
						...list.groups,
					]
				: list.groups;
		this.follow(
			drawn
				.filter((group) => group.items.length > 0)
				.map((group) => ({ ...group, items: group.items.map(withPlainGradients) })),
			at,
		);
	}

	private get reach() {
		return Math.max(this.width, this.height) / 40;
	}

	private shot(path: TPath) {
		let shot = this.shots.get(path);

		if (!shot) {
			shot = shotOf(path);
			this.shots.set(path, shot);
		}

		return shot;
	}

	private newTrack(path: TPath, at: number) {
		const shot = this.shot(path);
		let track = this.newTracks.get(shot);

		if (!track) {
			track = new PathTrack(at).put(shot, at);
			this.newTracks.set(shot, track);
		}

		return track;
	}

	private follow(drawn: IDrawGroup[], at: number) {
		const places = new Map(this.groups.map((group, i) => [group.key, i]));
		const times = new Map<string, number>();
		const keys = drawn.map((group) => {
			const kind = `${group.shapeId}|${kindOfGroup(group)}`;
			const nth = times.get(kind) ?? 0;
			times.set(kind, nth + 1);

			return `${kind}|${nth}`;
		});
		// Without an id that's known, by what it's made of and where it is.
		const isAllKnown = keys.every((key) => places.has(key));
		const pairs = isAllKnown
			? keys.map((key) => places.get(key) as number)
			: pairedUp(
					this.groups.map((group) => this.toldOfTrack(group, at)),
					drawn.map((group, i) => this.toldOfGroup(group, places.get(keys[i]) ?? -1)),
					this.reach,
				);
		const inOrder = longestRise(pairs);
		const made = drawn.map((group, i) => {
			const known = inOrder.has(i) ? pairs[i] : -1;
			const track = known >= 0 ? this.groups[known] : this.newGroup(group, keys[i], at);

			if (known >= 0) {
				track.key = keys[i];
			}

			this.put(track, group, at);

			return { at: known, made: track };
		});
		this.groups = mergedInOrder(this.groups, made);
	}

	private toldOfTrack(group: IGroupTrack, at: number): ITold {
		const [first] = group.slots;

		return {
			make: `${group.key.split("|").slice(1, -1).join("|")}|${group.slots.length}|${first?.look}|${first?.path.now?.make}`,
			look: `${group.key.split("|").slice(1, -1).join("|")}|${first?.look}`,
			size: first?.path.now?.row.length ?? 0,
			place: once(() => (first ? placeOfSlot(first) : [0, 0])),
			isFresh: group.shown.last === at - 1,
		};
	}

	private toldOfGroup(group: IDrawGroup, known: number): ITold {
		const [first] = group.items;
		const kind = kindOfGroup(group);
		const look = lookOf(first);

		return {
			make: `${kind}|${group.items.length}|${look}|${this.shot(first.path).make}`,
			look: `${kind}|${look}`,
			size: this.shot(first.path).row.length,
			place: once(() => middleOf(this.shot(first.path), first.matrix)),
			known,
		};
	}

	private newGroup(group: IDrawGroup, key: string, at: number): IGroupTrack {
		return {
			from: at,
			key,
			shown: new Presence(),
			blend: group.blend,
			hasGlowColor: !!group.glow?.color,
			opacity: new Rows(1),
			glow: group.glow ? new Rows(6) : null,
			clips: (group.clips ?? []).map((clip) => this.newTrack(clip, at)),
			layerIds: [],
			slots: [],
			whole: new WholeMove(),
			frame: null,
		};
	}

	private put(track: IGroupTrack, group: IDrawGroup, at: number) {
		const put = (rows: Rows, row: number[]) => {
			rows.holdTo(at - track.from);
			rows.push(row);
		};
		track.shown.mark(at);
		put(track.opacity, [group.opacity]);

		if (track.glow && group.glow) {
			const { r, g, b, a } = parseColor(group.glow.color ?? "#000000");
			put(track.glow, [r, g, b, a, group.glow.radius, group.glow.strength]);
		}

		track.clips = track.clips.map((clip, i) =>
			group.clips?.[i] ? clip.put(this.shot(group.clips[i]), at) : clip,
		);
		const layers = group.layers ?? [];

		if (layers.some((layer) => !track.layerIds.includes(layer.id))) {
			// A group may start to fade later than another around it: their order is the same.
			const ids = layers.map((layer) => layer.id);
			track.layerIds = [
				...ids.flatMap((id, i) => {
					const next = track.layerIds.indexOf(id);
					const last = i > 0 ? track.layerIds.indexOf(ids[i - 1]) : -1;

					return next < 0 ? [id] : [...track.layerIds.slice(last + 1, next), id];
				}),
				...track.layerIds.slice(Math.max(...ids.map((id) => track.layerIds.indexOf(id)), -1) + 1),
			];
		}

		for (const layer of layers) {
			this.putLayer(layer, at);
		}

		this.putItems(track, group.items.flatMap(sizeBySize), at, group.shapeId.endsWith(TRAIL_ENDING));
	}

	private putLayer(layer: IDrawLayer, at: number) {
		let kept = this.layers.get(layer.id);

		if (!kept) {
			kept = {
				from: at,
				blend: layer.blend,
				opacity: [],
				blur: new Rows(1),
				clips: (layer.clips ?? []).map((clip) => this.newTrack(clip, at)),
				prints: (layer.prints ?? []).map(({ curves }) => ({
					matrix: new Rows(6),
					curves: curves.map((values) => new Rows(values.length)),
				})),
			};
			this.layers.set(layer.id, kept);
		}

		if (kept.opacity[at] !== undefined) {
			return;
		}

		const { from, blur, clips, prints } = kept;
		const put = (rows: Rows, row: number[]) => {
			rows.holdTo(at - from);
			rows.push(row);
		};
		kept.opacity[at] = layer.opacity;
		put(blur, [layer.blur ?? 0]);
		kept.clips = clips.map((clip, i) =>
			layer.clips?.[i] ? clip.put(this.shot(layer.clips[i]), at) : clip,
		);
		prints.forEach(({ matrix, curves }, i) => {
			const now = layer.prints?.[i];

			if (now) {
				put(matrix, now.matrix);
				curves.forEach((rows, channel) => {
					put(rows, now.curves[channel]);
				});
			}
		});
	}

	private putItems(track: IGroupTrack, items: IDrawItem[], at: number, isTrail: boolean) {
		const looks = items.map(lookOf);

		if (isTrail) {
			// A band of a trail is told by how far behind its rider it is, the last being at it.
			// It goes farther in a moment than the next is away, so where it is says nothing.
			const before = track.slots.length - items.length;
			const bands = items.map((item, i) => {
				const known = track.slots[before + i] as ISlot | undefined;
				const isIts = known?.look === looks[i];
				const slot = isIts ? known : this.newSlot(item, looks[i], at);
				this.putItem(slot, item, at);

				return { at: isIts ? before + i : -1, made: slot };
			});
			track.slots = mergedInOrder(track.slots, bands);

			return;
		}

		const known = track.slots.map(
			(slot): ITold => ({
				make: `${slot.look}|${slot.path.now?.make}`,
				look: slot.look,
				size: slot.path.now?.row.length ?? 0,
				place: once(() => placeOfSlot(slot)),
				isFresh: slot.shown.last === at - 1,
				color: colorOfSlot(slot),
			}),
		);
		const now = items.map(
			(item, i): ITold => ({
				make: `${looks[i]}|${this.shot(item.path).make}`,
				look: looks[i],
				size: this.shot(item.path).row.length,
				place: once(() => middleOf(this.shot(item.path), item.matrix)),
				color: colorOfItem(item),
			}),
		);
		// A shape that turns fast goes farther in a moment than its copies are apart.
		const fresh = track.slots.filter((slot) => slot.shown.last === at - 1);
		const isSame =
			fresh.length === items.length &&
			fresh.every((slot, i) => {
				const last = slot.path.now;
				const shot = this.shot(items[i].path);

				return slot.look === looks[i] && last !== null && (last === shot || isSameShot(last, shot));
			});

		if (!isSame && this.putTogether(track, items, looks, at)) {
			return;
		}

		const pairs = isSame
			? track.slots.flatMap((slot, i) => (slot.shown.last === at - 1 ? [i] : []))
			: pairedUp(known, now, this.reach);
		const made = items.map((item, i) => {
			const slot = pairs[i] >= 0 ? track.slots[pairs[i]] : this.newSlot(item, looks[i], at);
			this.putItem(slot, item, at);

			return { at: pairs[i], made: slot };
		});
		track.slots = mergedInOrder(track.slots, made);
	}

	/**
	 * Puts the things of a group that go together, as the cells of a tiling that turns.
	 * In a frame that goes with them, where most of them stay as they are.
	 * Says whether they do.
	 */
	private putTogether(track: IGroupTrack, items: IDrawItem[], looks: string[], at: number) {
		if (!track.frame && !canGoTogether(track, items)) {
			return false;
		}

		const spotOf = (make: string, shot: IShot, matrix: ArrayLike<number>) => ({
			make,
			points: () => pointsOnPage(shot, matrix),
		});
		const fresh = track.slots.flatMap((slot, i) => (slot.shown.last === at - 1 ? [i] : []));
		const were = fresh.map((i) => {
			const { look, path, matrix } = track.slots[i];
			const shot = path.now as IShot;

			return spotOf(`${look}|${shot.make}`, shot, matrix.row(matrix.count - 1));
		});
		const are = items.map((item, i) => {
			const shot = this.shot(item.path);

			return spotOf(`${looks[i]}|${shot.make}`, shot, item.matrix);
		});
		const together = track.whole.find(were, are, [this.width / 2, this.height / 2]);

		if (!track.frame && (!together || this.isStill(together.move))) {
			return false;
		}

		const frame = track.frame ?? track.slots[0].matrix;

		if (!track.frame) {
			track.frame = frame;

			for (const slot of track.slots) {
				slot.matrix = frame;
			}
		}

		frame.holdTo(at - track.from);
		const before = Array.from(frame.row(frame.count - 1)) as TMatrix;
		const now = together ? multiply(together.move, before) : before;
		frame.push(now);
		const inside = invert(now);
		const shots = items.map(
			({ path, matrix }): IShot => ({
				make: this.shot(path).make,
				row: pointsOnPage(this.shot(path), multiply(inside, matrix)),
			}),
		);
		const pairs = this.pairedInside(track, fresh, items, shots, at, together?.pairs ?? null);
		const grown = scaleOf(now);
		const made = items.map((item, i) => {
			const shot = shots[i];
			let slot = track.slots[pairs[i]] as ISlot | undefined;

			if (!slot) {
				slot = {
					...this.newSlot(item, looks[i], track.from),
					path: new PathTrack(track.from).put(shot, track.from),
					matrix: frame,
				};
				this.putLooks(slot, item, track.from, scaleOf(item.matrix) / grown);
			}

			const last = slot.path.now as IShot;
			slot.path = slot.path.put(this.isNoise(last, shot) ? last : shot, at);
			slot.shown.mark(at);
			this.putLooks(slot, item, at, scaleOf(item.matrix) / grown);

			return { at: pairs[i], made: slot };
		});
		track.slots = mergedInOrder(track.slots, made);

		return true;
	}

	/** Which is which, of things in a frame that goes with them: -1 for a new one. */
	private pairedInside(
		track: IGroupTrack,
		fresh: number[],
		items: IDrawItem[],
		shots: IShot[],
		at: number,
		known: number[] | null,
	) {
		const told = (look: string, shot: IShot): ITold => ({
			make: `${look}|${shot.make}`,
			look,
			size: shot.row.length,
			place: once(() => middleOf(shot, IDENTITY)),
		});
		const were = track.slots.map((slot) => ({
			...told(slot.look, slot.path.now as IShot),
			color: colorOfSlot(slot),
			isFresh: slot.shown.last === at - 1,
		}));
		const are = shots.map((shot, i) => ({
			...told(lookOf(items[i]), shot),
			color: colorOfItem(items[i]),
		}));

		if (!known) {
			return pairedUp(were, are, this.reach);
		}

		const pairs = known.map((nth) => (nth < 0 ? -1 : fresh[nth]));
		// Those that aren't the same any more.
		// Only stripes, of which none is known, show other parts of themselves far apart.
		const farthest = known.some((nth) => nth >= 0) ? this.reach : Number.POSITIVE_INFINITY;
		const mayBeOne = (was: number, i: number, away: number) => {
			const [before, now] = [track.slots[was].path.now as IShot, shots[i]];

			return STRAIGHT.test(before.make) && STRAIGHT.test(now.make)
				? away < farthest && isOneCell(cornersOf(now.row), cornersOf(before.row))
				: away < this.reach;
		};
		const used = new Set(pairs);
		const left = fresh.filter((i) => !used.has(i));
		const near = are.flatMap((one, i) =>
			pairs[i] >= 0
				? []
				: left.flatMap((was) => {
						const away = distance(one.place(), were[was].place());
						const isAlike = one.look === were[was].look && !isOtherColor(one, were[was]);

						return isAlike && mayBeOne(was, i, away) ? [{ i, was, away }] : [];
					}),
		);

		for (const { i, was } of near.sort((one, other) => one.away - other.away)) {
			if (pairs[i] < 0 && !used.has(was)) {
				pairs[i] = was;
				used.add(was);
			}
		}

		const inOrder = longestRise(pairs);

		return pairs.map((pair, i) => (inOrder.has(i) ? pair : -1));
	}

	/** Whether a move takes nothing on the page anywhere. */
	private isStill(move: TMatrix) {
		const { width, height } = this;

		return [
			[0, 0],
			[width, 0],
			[0, height],
		].every(([x, y]) => distance(applyMatrix(move, [x, y]), [x, y]) < this.reach / 1000);
	}

	/** Whether two paths are one, but for what reckoning in and out of a frame does to numbers. */
	private isNoise(one: IShot, other: IShot) {
		return (
			one.make === other.make &&
			one.row.every((value, i) => Math.abs(value - other.row[i]) < this.reach / 20_000)
		);
	}

	private newSlot(item: IDrawItem, look: string, at: number): ISlot {
		return {
			from: at,
			look,
			item,
			shown: new Presence(),
			path: this.newTrack(item.path, at),
			clip: item.clip ? this.newTrack(item.clip, at) : null,
			matrix: new Rows(6),
			fill: item.fill ? new Rows(paintRow(item.fill.paint).length) : null,
			stroke: item.stroke ? new Rows(paintRow(item.stroke.paint).length) : null,
			line: item.stroke ? new Rows(4) : null,
		};
	}

	private putItem(slot: ISlot, item: IDrawItem, at: number) {
		slot.shown.mark(at);
		slot.path = slot.path.put(this.shot(item.path), at);

		if (slot.clip && item.clip) {
			slot.clip = slot.clip.put(this.shot(item.clip), at);
		}

		slot.matrix.holdTo(at - slot.from);
		slot.matrix.push(item.matrix);
		this.putLooks(slot, item, at);
	}

	/** What a slot is painted with, its lines so many times as wide as they say. */
	private putLooks(slot: ISlot, item: IDrawItem, at: number, wider = 1) {
		const put = (rows: Rows | null, row: number[]) => {
			rows?.holdTo(at - slot.from);
			rows?.push(row);
		};

		if (item.fill) {
			put(slot.fill, paintRow(item.fill.paint));
		}

		if (item.stroke) {
			put(slot.stroke, paintRow(item.stroke.paint));
			put(
				slot.line,
				lineRow(item.stroke).map((value) => value * wider),
			);
		}
	}

	/** Nothing more comes: everything is held to the last moment. */
	end() {
		const moments = this.times.length;
		const hold = (rows: Rows | null, from: number) => {
			rows?.holdTo(moments - from);
		};

		for (const { from, blur, clips, prints } of this.layers.values()) {
			for (const rows of [blur, ...prints.flatMap(({ matrix, curves }) => [matrix, ...curves])]) {
				hold(rows, from);
			}

			for (const clip of clips) {
				clip.end(moments);
			}
		}

		for (const group of this.groups) {
			hold(group.opacity, group.from);
			hold(group.glow, group.from);

			for (const clip of group.clips) {
				clip.end(moments);
			}

			for (const slot of group.slots) {
				slot.path.end(moments);
				slot.clip?.end(moments);

				for (const rows of [slot.matrix, slot.fill, slot.stroke, slot.line]) {
					hold(rows, slot.from);
				}
			}
		}
	}
}

const kindOfGroup = (group: IDrawGroup) =>
	`${group.blend}|${group.glow ? (group.glow.color ? "color" : "own") : ""}|${group.clips?.length ?? 0}|${(group.layers ?? []).filter(doesMore).map((layer) => layer.id)}`;

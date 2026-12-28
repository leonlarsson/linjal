import { centerOf, type IBounds, type TVec, unionBounds } from "#/lib/math";

import { holdTogether } from "./partPieces";
import { type IPart } from "./parts";
import { spreadOut } from "./partsInOrder";

/** Things that hold together while a drawing stays: a cup and its handle, a house and its path. */
export interface IBody {
	id: string;
	parts: IPart[];
	box: IBounds;
	middle: TVec;
	width: number;
	height: number;
	bulk: number;
	/** What the rest lies on (a badge's disc, a hill): it keeps still while they move. */
	isGround: boolean;
	/** Its place among the bodies, from 0 (first) to 1. */
	turn: number;
}

/**
 * Parts gathered into what can move without anything coming apart.
 * Whatever lies on a thing or half over it goes with it, but what lies on a ground is free of it.
 * With nothing free, the whole drawing is one body.
 */
export const bodiesOf = (parts: IPart[]): IBody[] => {
	if (parts.length === 0) {
		return [];
	}

	const isHost = new Set(parts.map((part) => part.on));
	const grounds = new Set<IPart>();

	for (const part of parts) {
		const isLarge = part.bulk > 0.3 || (part.on && grounds.has(part.on) && part.bulk > 0.1);

		if (isLarge && isHost.has(part)) {
			grounds.add(part);
		}
	}

	const free = parts.filter((part) => !grounds.has(part));
	const leader = new Map(free.map((part) => [part, part]));
	const leaderOf = (part: IPart): IPart => {
		const next = leader.get(part) ?? part;

		return next === part ? part : leaderOf(next);
	};
	free.forEach((part, i) => {
		for (const other of free.slice(0, i)) {
			if (part.on === other || holdTogether(part.box, other.box, 0.2)) {
				leader.set(leaderOf(part), leaderOf(other));
			}
		}
	});
	const together = new Map<IPart, IPart[]>();

	for (const part of free) {
		together.set(leaderOf(part), [...(together.get(leaderOf(part)) ?? []), part]);
	}

	const bodyOf = (own: IPart[], isGround: boolean): IBody => {
		const box = own.map((part) => part.box).reduce(unionBounds);

		return {
			id: own[0].id,
			parts: own,
			box,
			middle: centerOf(box),
			width: box.maxX - box.minX,
			height: box.maxY - box.minY,
			bulk: Math.max(...own.map((part) => part.bulk)),
			isGround,
			turn: Math.min(...own.map((part) => part.turn)),
		};
	};
	const bodies = [...together.values()].map((own) => bodyOf(own, false));
	const isStill = (body: IBody) => grounds.size > 0 && body.bulk > 0.2;

	if (bodies.every(isStill)) {
		return [{ ...bodyOf(parts, false), turn: 0 }];
	}

	const loose = bodies.filter((body) => !isStill(body));
	const turns = spreadOut(loose.map((body) => body.turn));

	return [
		...[...grounds].map((part) => bodyOf([part], true)),
		...bodies.filter(isStill).map((body) => ({ ...body, isGround: true })),
		...loose.map((body, i) => ({ ...body, turn: turns[i] })),
	];
};

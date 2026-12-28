import {
	applyMatrix,
	boundsOf,
	invert,
	isEmptyBounds,
	multiply,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

import { membersOf } from "../groups";
import { looseStampSpots, stampMatrix, stampSpots } from "../stamps";

import { chainsOf } from "./outlines";
import { type IPosedShape, type IScene, matrixOfShape } from "./posed";
import { localBoundsOf } from "./reach";

/** A shape's stamps at one moment: the shapes stamped, and where each stamp puts them on the page. */
export interface IStamped {
	/** The stamped shape, or every shape of the stamped group, as posed at this moment. */
	members: IPosedShape[];
	/** For each stamp: from where the stamped shapes are on the page to where that stamp is. */
	placements: TMatrix[];
}

const stampedOf = new WeakMap<IPosedShape, IStamped | null>();

/**
 * The shapes a stamp copies and the point of the page that goes onto the line: their middle, as
 * the document has them, carried as they're posed now, so their own motion shows in every stamp
 * but where they travel to doesn't. Null when there's nothing to copy.
 */
export const stampSourceOf = (
	scene: IScene,
	sourceId: string,
): { members: IPosedShape[]; anchor: TVec } | null => {
	const { doc } = scene;
	const bases =
		sourceId === ""
			? []
			: doc.groups.some((group) => group.id === sourceId)
				? membersOf(doc, sourceId)
				: doc.shapes.filter((shape) => shape.id === sourceId);
	const members = bases.flatMap((base) => scene.byId.get(base.id) ?? []);
	const corners = members.flatMap((member) => {
		const box = localBoundsOf(member.base);

		if (isEmptyBounds(box)) {
			return [];
		}

		const matrix = matrixOfShape(member.base);
		const around: TVec[] = [
			[box.minX, box.minY],
			[box.maxX, box.minY],
			[box.maxX, box.maxY],
			[box.minX, box.maxY],
		];

		return around.map((corner) => applyMatrix(matrix, corner));
	});

	if (corners.length === 0) {
		return null;
	}

	const box = boundsOf(corners);
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	// A shape is carried as it's posed; a group as one, by what moves it as a whole (its
	// transform, its own effects, the line it rides), so one of its shapes moving inside it
	// doesn't drag the rest along.
	const [first] = members;
	const carry =
		members.length === 1
			? multiply(first.matrix, invert(matrixOfShape(first.base)))
			: multiply(first.matrix, invert(matrixOfShape(first.shape)));

	return { members, anchor: applyMatrix(carry, middle) };
};

/**
 * Where a shape's stamps are at this moment (`doc/stamps.ts`), or null when it has none to
 * draw: stamps off, nothing chosen, or what's chosen is gone or holds the shape itself. Hidden
 * stamped shapes still stamp: hiding the one drawn apart is how it's kept out of view.
 */
export const stampsOf = (scene: IScene, posed: IPosedShape): IStamped | null => {
	const known = stampedOf.get(posed);

	if (known !== undefined) {
		return known;
	}

	const { doc, time } = scene;
	const { stamps } = posed.shape;
	let answer: IStamped | null = null;
	const sourceId = stamps.enabled ? stamps.sourceId : "";
	const source = sourceId === "" ? null : stampSourceOf(scene, sourceId);

	if (source && !source.members.some((member) => member.base.id === posed.base.id)) {
		const { members } = source;
		const toOrigin = translation(-source.anchor[0], -source.anchor[1]);
		const chains = chainsOf(
			posed.shape.edges.filter((edge) => !edge.isHidden),
			posed.index,
		);
		const onLines = new Set(posed.shape.edges.flatMap((edge) => [edge.a, edge.b]));
		const loose = posed.shape.points
			.filter((point) => !onLines.has(point.id))
			.map((point): TVec => [point.x, point.y]);
		const spots = [
			...stampSpots(stamps, chains, time, doc.animation.duration, {
				start: posed.shape.stroke.trimStart,
				end: posed.shape.stroke.trimEnd,
			}),
			...looseStampSpots(loose),
		];
		const placements = posed.copies.flatMap((copy) =>
			spots.map((spot) => multiply(copy, multiply(stampMatrix(stamps, spot), toOrigin))),
		);
		answer = { members, placements };
	}

	stampedOf.set(posed, answer);

	return answer;
};

import { type TPattern } from "#/doc/patterns/patternSchema";
import { type TShape } from "#/doc/schema/shape";
import {
	add,
	applyMatrix,
	clamp,
	degToRad,
	multiply,
	rotate,
	rotation,
	round,
	scale,
	scaling,
	sub,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

import { isRepeating } from "./repeats";

/**
 * A pattern's crop: which part of it shows in the picture, as with a photo in its frame: it's made for the whole
 * picture as ever, from the same settings and seed, and then shown nearer, turned and moved.
 * Nothing of it is thrown or laid out again, so what's on show is the very same pattern, and as
 * it's made of lines it's as sharp however near. The margin, what fills it, the borders and the
 * finishes stay where they are.
 *
 * It always covers what's inside the margin. Turned, it's at least as near as its corners need;
 * and `x` and `y` go from its one side on show to its other, so any from 0 to 1 leave nothing bare
 * at any zoom and any turn, and each can be keyframed alone.
 */

export type TCrop = TPattern["crop"];
type TBox = TPattern["box"];

/** How large what's inside the margin is, in px. Places in it are shares of it. */
export interface IFrameSize {
	width: number;
	height: number;
}

export const WHOLE_PATTERN: TCrop = { zoom: 1, x: 0.5, y: 0.5, rotation: 0 };
/** What its settings are called, in the panel and on the timeline. */
export const CROP_NAMES = {
	zoom: "Zoom",
	rotation: "Rotation",
	x: "Across",
	y: "Down",
} as const satisfies Record<keyof TCrop, string>;
/** How near a pattern comes at the most: the schema's own limit. */
export const MOST_CROP_ZOOM = 8;
/** How near a drag brings it by itself, so there's something outside the picture to move in. */
const DRAGGED_ZOOM = 1.6;
/** The least a side counts for as a drag brings it nearer: right beside it, it'd take no end of zoom. */
const LEAST_SIDE = 0.3;
const MIDDLE: TVec = [0.5, 0.5];

/** Why a pattern can't be cropped, or null where it can. */
export const whyNoCrop = (
	settings: Pick<TPattern, "kind" | "repeats" | "variant">,
): string | null =>
	isRepeating(settings)
		? "A tile that repeats is shown whole, or its edges wouldn't meet the next one's."
		: null;

/** Whether a crop shows a pattern as it was made. */
export const isWhole = ({ zoom, rotation: degrees }: TCrop) => zoom <= 1 && degrees % 360 === 0;

/** How a pattern is cropped, or null where it's shown whole. */
export const cropOf = (settings: Omit<TPattern, "box">): TCrop | null =>
	isWhole(settings.crop) || whyNoCrop(settings) ? null : settings.crop;

/** How far a turned picture reaches from its middle, across and down, in px. */
const halfReach = ({ width, height }: IFrameSize, degrees: number): TVec => {
	const [cos, sin] = [Math.abs(Math.cos(degToRad(degrees))), Math.abs(Math.sin(degToRad(degrees)))];

	return [(width * cos + height * sin) / 2, (width * sin + height * cos) / 2];
};

/** How near a pattern has to be to cover the picture as it's turned. */
const coveringZoom = (size: IFrameSize, degrees: number) => {
	const [across, down] = halfReach(size, degrees);

	return Math.max((across * 2) / size.width, (down * 2) / size.height, 1);
};

/** How near a pattern is shown: as its crop says, or nearer where its turn needs that. */
export const zoomOfCrop = ({ zoom, rotation: degrees }: TCrop, size: IFrameSize) =>
	Math.max(zoom, coveringZoom(size, degrees));

/** From a place in the pattern as it's made to where it's seen, both in px from the corner. */
const matrixInFrame = (crop: TCrop, size: IFrameSize): TMatrix => {
	const { width, height } = size;
	const zoom = zoomOfCrop(crop, size);
	const [across, down] = scale(halfReach(size, crop.rotation), 1 / zoom);
	// Which place of it is in the middle of the picture.
	const x = across + crop.x * Math.max(width - across * 2, 0);
	const y = down + crop.y * Math.max(height - down * 2, 0);
	const turned = multiply(rotation(degToRad(crop.rotation)), scaling(zoom, zoom));

	return multiply(translation(width / 2, height / 2), multiply(turned, translation(-x, -y)));
};

/** The same on the page, for the box a pattern's made for. */
export const matrixOfCrop = (crop: TCrop, box: TBox): TMatrix => {
	const size = { width: box.maxX - box.minX, height: box.maxY - box.minY };
	const onPage = multiply(translation(box.minX, box.minY), matrixInFrame(crop, size));

	return multiply(onPage, translation(-box.minX, -box.minY));
};

const inPx = ([x, y]: TVec, { width, height }: IFrameSize): TVec => [x * width, y * height];
const inShares = ([x, y]: TVec, { width, height }: IFrameSize): TVec => [x / width, y / height];

/** Where a place of the pattern as it's made is seen. */
export const seenAt = (crop: TCrop | null, size: IFrameSize, place: TVec): TVec =>
	crop ? inShares(applyMatrix(matrixInFrame(crop, size), inPx(place, size)), size) : place;

/** Which place of the pattern as it's made is seen there. */
export const placeSeenAt = (crop: TCrop | null, size: IFrameSize, seen: TVec): TVec => {
	if (!crop) {
		return seen;
	}

	const zoom = zoomOfCrop(crop, size);
	const corner = applyMatrix(matrixInFrame(crop, size), [0, 0]);
	const by = sub(inPx(seen, size), corner);

	return inShares(scale(rotate(by, degToRad(-crop.rotation)), 1 / zoom), size);
};

/** How far a place that's seen there is from the middle of the picture, as the pattern lies. */
const awayFromMiddle = (seen: TVec, size: IFrameSize, degrees: number) =>
	rotate(sub(inPx(seen, size), inPx(MIDDLE, size)), degToRad(-degrees));

/** A crop with the place of the pattern seen there, or as near to that as leaves nothing bare. */
const holding = (crop: TCrop, size: IFrameSize, place: TVec, seen: TVec): TCrop => {
	const zoom = zoomOfCrop(crop, size);
	const middle = sub(inPx(place, size), scale(awayFromMiddle(seen, size, crop.rotation), 1 / zoom));
	const reach = scale(halfReach(size, crop.rotation), 1 / zoom);
	const [x, y] = ([0, 1] as const).map((axis) => {
		const side = axis === 0 ? size.width : size.height;
		const room = side - reach[axis] * 2;
		const was = axis === 0 ? crop.x : crop.y;

		// With no room to move in, where it was is as good as anywhere.
		return room > side * 1e-6 ? clamp((middle[axis] - reach[axis]) / room, 0, 1) : was;
	});

	return { ...crop, x: round(x, 5), y: round(y, 5) };
};

/** An angle as the setting has it, within half a turn either way. */
const withinHalfTurn = (degrees: number) => {
	const within = (((degrees % 360) + 540) % 360) - 180;

	return within === -180 && degrees > 0 ? 180 : within;
};

/** What a crop is changed to: nearer or turned, what's seen at `at` (the middle) staying there. */
export const cropWith = (
	crop: TCrop,
	size: IFrameSize,
	{ zoom, rotation: degrees }: Partial<Pick<TCrop, "zoom" | "rotation">>,
	at: TVec = MIDDLE,
	/** Where that's to be seen, if it's moved as well: under two fingers. */
	to: TVec = at,
): TCrop => {
	const turned = degrees === undefined ? crop.rotation : round(withinHalfTurn(degrees), 1);
	// No nearer than its turn needs is as far out as it goes: it's whole again once it's turned back.
	const isOut = zoom !== undefined && zoom <= coveringZoom(size, turned) * 1.0005;
	const near = isOut ? 1 : round(clamp(zoom ?? crop.zoom, 1, MOST_CROP_ZOOM), 3);
	const next = { ...crop, zoom: near, rotation: turned };

	return holding(next, size, placeSeenAt(crop, size, at), to);
};

/**
 * A crop with the pattern dragged from one place of the picture to another. It goes as far as
 * there's any of it outside; where there's too little, as with one that's shown whole, it comes
 * just near enough to follow the hand, up to a point.
 */
export const draggedCrop = (crop: TCrop, size: IFrameSize, from: TVec, to: TVec): TCrop => {
	const place = inPx(placeSeenAt(crop, size, from), size);
	const away = awayFromMiddle(to, size, crop.rotation);
	const reach = halfReach(size, crop.rotation);
	const zoom = zoomOfCrop(crop, size);
	// How much of the pattern can be seen at once with that place there: its nearest sides say.
	const seen = ([0, 1] as const).flatMap((axis) => {
		const side = axis === 0 ? size.width : size.height;

		return [
			[place[axis], reach[axis] + away[axis]],
			[side - place[axis], reach[axis] - away[axis]],
		].map(([has, wants]) => (wants > 0 ? Math.max(has, side * LEAST_SIDE) / wants : 1));
	});
	const needed = Math.min(1 / Math.min(...seen), coveringZoom(size, crop.rotation) * DRAGGED_ZOOM);
	const near = needed > zoom * 1.0005 ? round(needed, 3) : crop.zoom;

	return holding({ ...crop, zoom: near }, size, inShares(place, size), to);
};

/** A corner of the picture, as shares of it: 0 its left or top side, 1 its right or bottom one. */
export type TCropCorner = readonly [0 | 1, 0 | 1];

/** A place of the picture as it's seen, once it's drawn in or out to a share of itself from a corner. */
const pulledPlace = ([x, y]: TVec, corner: TCropCorner, share: number): TVec => {
	const [heldX, heldY] = [1 - corner[0], 1 - corner[1]];

	return [heldX + (x - heldX) * share, heldY + (y - heldY) * share];
};

/** How far a corner of the picture can be pulled out before it's past the pattern's own edge. */
export const mostPulled = (crop: TCrop, size: IFrameSize, corner: TCropCorner): number => {
	const isInside = (share: number) =>
		(
			[
				[0, 0],
				[1, 0],
				[0, 1],
				[1, 1],
			] as const
		).every((one) =>
			placeSeenAt(crop, size, pulledPlace([...one], corner, share)).every(
				(at) => at >= -1e-4 && at <= 1.0001,
			),
		);
	let [least, most] = [1, zoomOfCrop(crop, size)];

	if (isInside(most)) {
		return most;
	}

	for (let i = 0; i < 20; i++) {
		const middle = (least + most) / 2;

		if (isInside(middle)) {
			least = middle;
		} else {
			most = middle;
		}
	}

	return least;
};

/**
 * A crop to the part a corner was pulled to, the corner across from it held still: a `part` of the
 * picture, seen as large as `share` of it, which is all of it once it fills the picture.
 */
export const pulledCrop = (
	crop: TCrop,
	size: IFrameSize,
	corner: TCropCorner,
	part: number,
	share = 1,
): TCrop =>
	cropWith(
		crop,
		size,
		{ zoom: (zoomOfCrop(crop, size) * share) / part },
		pulledPlace(MIDDLE, corner, part),
		pulledPlace(MIDDLE, corner, share),
	);

/** A pattern's shapes as they're cropped in the box they were made for, over any turn or move they're made with. */
export const croppedShapes = (shapes: TShape[], crop: TCrop, box: TBox): TShape[] => {
	const matrix = matrixOfCrop(crop, box);
	const zoom = Math.hypot(matrix[0], matrix[1]);

	return shapes.map((shape) => {
		const { glow, origin, transform: own } = shape;
		const at = sub(applyMatrix(matrix, add(origin, [own.x, own.y])), origin);

		return {
			...shape,
			transform: {
				x: at[0],
				y: at[1],
				rotation: own.rotation + crop.rotation,
				scaleX: own.scaleX * zoom,
				scaleY: own.scaleY * zoom,
			},
			// A glow is measured on the page, whatever a shape's own size is.
			glow: glow.enabled ? { ...glow, radius: glow.radius * zoom } : glow,
		};
	});
};

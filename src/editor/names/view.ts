import type { INamePlan } from "./doc";

/** The shapes a word's picture is made in, each composed for itself. */
export const NAME_SHAPES = [
	{ id: "phone", name: "Phone wallpaper", width: 1290, height: 2796 },
	{ id: "desktop", name: "Desktop wallpaper", width: 2560, height: 1440 },
	{ id: "square", name: "Square post", width: 1080, height: 1080 },
] as const;

export type TNameShapeId = (typeof NAME_SHAPES)[number]["id"];

export const nameShapeOf = (id: TNameShapeId) =>
	NAME_SHAPES.find((shape) => shape.id === id) ?? NAME_SHAPES[0];

export interface ISize {
	width: number;
	height: number;
}

/** The shape a window shows a picture in by itself: the one that fills it with the least cut off. */
export const shapeForWindow = ({ width, height }: ISize): TNameShapeId => {
	const across = width / Math.max(height, 1);
	return across < 0.95 ? "phone" : across < 1.5 ? "square" : "desktop";
};

/** Room left round a picture shown whole, and round the word in one that fills its room. */
const MARGIN = 20;
const WORD_MARGIN = 14;

/**
 * Where a picture goes in the room for it. It fills the room, its word in the middle, and is cut
 * off where it's larger, as a wallpaper is; but never through the word, for which it's made
 * smaller (a picture of words all over is the same wherever it's cut). Shown whole, it stands in
 * the room with a little space round it.
 */
export const placeInRoom = (
	{ width, height, wordBox }: Pick<INamePlan, "width" | "height" | "wordBox">,
	room: ISize,
	isWhole: boolean,
) => {
	const whole = (margin: number) =>
		Math.max(
			Math.min((room.width - margin * 2) / width, (room.height - margin * 2) / height),
			0.001,
		);
	if (isWhole) {
		const scale = whole(MARGIN);
		return {
			scale,
			x: (room.width - width * scale) / 2,
			y: (room.height - height * scale) / 2,
		};
	}
	const { minX, minY, maxX, maxY } = wordBox ?? {
		minX: width / 2,
		minY: height / 2,
		maxX: width / 2,
		maxY: height / 2,
	};
	const forWord = Math.min(
		(room.width - WORD_MARGIN * 2) / Math.max(maxX - minX, 1),
		(room.height - WORD_MARGIN * 2) / Math.max(maxY - minY, 1),
	);
	const scale = Math.max(
		Math.min(Math.max(room.width / width, room.height / height), forWord),
		whole(0),
	);
	/** The word's middle in the room's, as far as that shows nothing past the picture's edges. */
	const along = (size: number, side: number, middle: number) =>
		side * scale <= size
			? (size - side * scale) / 2
			: Math.min(Math.max(size / 2 - middle * scale, size - side * scale), 0);
	return {
		scale,
		x: along(room.width, width, (minX + maxX) / 2),
		y: along(room.height, height, (minY + maxY) / 2),
	};
};

/**
 * The moment for a still of a picture that was moving when it was asked for: the nearest one at
 * which the word reads best. Someone who stopped it themselves gets the very moment they stopped at.
 */
export const clearestNear = (
	{ clearest, duration }: Pick<INamePlan, "clearest" | "duration">,
	time: number,
) => {
	const awayFrom = (moment: number) => {
		const apart = Math.abs(moment - time);
		return Math.min(apart, duration - apart);
	};
	return clearest.length === 0
		? time
		: clearest.reduce((best, moment) => (awayFrom(moment) < awayFrom(best) ? moment : best));
};

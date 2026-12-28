import { add, angleOf, clamp, degToRad, radToDeg, rotate, scale, type TVec } from "#/lib/math";
import type { ISize } from "#/lib/size";

/** How far from the middle the arm reaches, in px: the least and the most, and as shares of what's there. */
const ARM: TVec = [84, 180];
const ARM_OF_PICTURE = 0.62;
const ARM_OF_ROOM = 0.42;
/** The nearest two grips on the arm are to each other, in px: a finger takes more room. */
const APART = { mouse: 38, finger: 48 };
/** Which way the arm is for a pattern that has no angle, in degrees: up and to the right. */
const REST_ANGLE = -32;
/** How near the room's edge a grip may be, in px. */
const EDGE = 18;

export const degreesOf = (way: TVec) => radToDeg(angleOf(way));
export const wayOf = (degrees: number): TVec => rotate([1, 0], degToRad(degrees));
export const along = (from: TVec, way: TVec, by: number): TVec => add(from, scale(way, by));

interface IArmAsked {
	/** Where the picture's shown in the room there is for pictures, in px, and that room. */
	area: ISize & { left: number; top: number };
	room: ISize;
	/** Where it starts from, or nothing where the pattern has no middle that's in sight. */
	middle: TVec | null;
	/** Which way it goes, in degrees, or nothing for a pattern that has no angle. */
	angle: number | null;
	/** Whether there's a grip at its end, to turn it by. */
	hasTurn: boolean;
	isCoarse: boolean;
}

export const isInRoom = ([x, y]: TVec, room: ISize) =>
	x >= EDGE && y >= EDGE && x <= room.width - EDGE && y <= room.height - EDGE;

const seenMiddle = (start: number, length: number, all: number) =>
	(Math.max(start, 0) + Math.min(start + length, all)) / 2;

/** The arm from a pattern's middle: turned about where its end would be out of the room. */
export const armOf = ({ area, room, middle, angle, hasTurn, isCoarse }: IArmAsked) => {
	const pivot: TVec = middle ?? [
		seenMiddle(area.left, area.width, room.width),
		seenMiddle(area.top, area.height, room.height),
	];
	const length = Math.min(
		clamp(Math.min(area.width, area.height) * ARM_OF_PICTURE, ...ARM),
		Math.min(room.width, room.height) * ARM_OF_ROOM,
	);
	const nearest = isCoarse ? APART.finger : APART.mouse;
	const ownWay = wayOf(angle ?? REST_ANGLE);
	const isFlipped =
		!isInRoom(along(pivot, ownWay, length), room) && isInRoom(along(pivot, ownWay, -length), room);

	return {
		pivot,
		length,
		way: (isFlipped ? [-ownWay[0], -ownWay[1]] : ownWay) as TVec,
		/** How near the middle and how far from it the grip along it goes, in px. */
		nearest,
		farthest: Math.max(hasTurn ? length - nearest : length, nearest),
	};
};

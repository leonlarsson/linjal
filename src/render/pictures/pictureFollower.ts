import { matrixOfCrop } from "#/doc/patterns/shared/crop";
import { boxInsideMargin, finestSizeIn } from "#/doc/patterns/sizes";
import { type IPatternPicture } from "#/editor/patterns/patternLink";
import {
	around,
	degToRad,
	invert,
	length,
	multiply,
	rotation,
	scaling,
	sub,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

import type { IPlacing } from "./restedDrawing";

type TSettings = IPatternPicture["settings"];

/** What was changed of a pattern, and about where the picture before would be moved to match. */
interface IMoveOf {
	what: "size" | "angle" | "center" | "crop";
	/** By what's held still in it: its middle, or the corner it's laid from. */
	moves: { about: "middle" | "corner"; move: TMatrix }[];
	/** Far enough that what comes can tell whether it was right. */
	isTelling: boolean;
	/** The very same pattern, moved: it's right whatever the kind, and needs no telling. */
	isSure?: boolean;
}

/**
 * How a picture would be moved to look as it would with other settings, in its own px: larger
 * for another size, turned for another angle, along for another middle. Null where something
 * else was changed, or more than one of them.
 */
export const moveBetween = (
	from: TSettings,
	to: TSettings,
	{ width, height }: { width: number; height: number },
): IMoveOf | null => {
	const changed = (Object.keys(to) as (keyof TSettings)[]).filter((key) => from[key] !== to[key]);
	const [what] = changed;

	if (changed.length === 1 && what === "crop") {
		const { box } = boxInsideMargin({ minX: 0, minY: 0, maxX: width, maxY: height }, to.margin);
		const move = multiply(matrixOfCrop(to.crop, box), invert(matrixOfCrop(from.crop, box)));

		return { what, moves: [{ about: "middle", move }], isTelling: false, isSure: true };
	}

	if (changed.length !== 1 || (what !== "size" && what !== "angle" && what !== "center")) {
		return null;
	}

	const { margin } = to;
	const at = (share: number, side: number) => margin + share * (side - margin * 2);
	const middle: TVec = [at(to.center[0], width), at(to.center[1], height)];

	if (what === "center") {
		const by = sub(middle, [at(from.center[0], width), at(from.center[1], height)]);

		return {
			what,
			moves: [{ about: "middle", move: translation(...by) }],
			isTelling: length(by) > Math.min(width, height) * 0.02,
		};
	}

	const turned = degToRad(to.angle - from.angle);
	// Below its finest a pattern is drawn as at that.
	const sizeOf = (settings: TSettings) =>
		Math.max(settings.size, finestSizeIn(settings, { width, height }));
	const larger = sizeOf(to) / sizeOf(from);
	const change = what === "size" ? scaling(larger, larger) : rotation(turned);

	return {
		what,
		moves: [
			{ about: "middle", move: around(middle, change) },
			{ about: "corner", move: around([margin, margin], change) },
		],
		isTelling: Math.abs(what === "size" ? larger - 1 : turned) > 0.03,
	};
};

/** How long the real picture may take before the one before is moved for it, in ms. */
const LATE_MS = 90;
/** How much nearer to the real one a moved picture has to be than the one before as it was. */
const NEARER = 0.8;
/** How wide the small pictures are that are compared, in px. */
const COMPARED_WIDTH = 96;

/** How far two pictures of a size are from each other. */
export const apart = (one: Uint8ClampedArray, other: Uint8ClampedArray) =>
	one.reduce((sum, value, i) => sum + Math.abs(value - other[i]), 0) / one.length;

interface IWanted {
	canvas: HTMLCanvasElement;
	/** The picture as it's to be, and the one the canvas has now. */
	picture: IPatternPicture;
	drawn: IPatternPicture;
	/** How large it is, in its own px, and where it is on the canvas. */
	whole: { width: number; height: number };
	placing: IPlacing;
}

/**
 * For a pattern that takes long to draw, dragged on its picture: until the real one comes, the
 * last one is made larger, turned or moved at once. Only where that's true to it: many patterns
 * aren't laid out larger or turned as a whole (their colors stay, or other cells come), and a
 * picture that did something else first would be worse than one that waits. So each real picture
 * is held against the last one moved and unmoved, and what's nearer is done from then on.
 */
export const newPictureFollower = () => {
	/** By kind, style and what's changed: what a picture is moved about, or null to leave it. */
	const known = new Map<string, "middle" | "corner" | null>();
	// What's gone by through one drag: another way halfway would make the picture jump.
	const held: typeof known = new Map();
	let last: { canvas: HTMLCanvasElement; picture: IPatternPicture; placing: IPlacing } | null =
		null;
	let lateSince = 0;

	/** Draws the last picture where the canvas has the picture now, moved, or as it was for null. */
	const put = (
		ctx: CanvasRenderingContext2D,
		{ whole, placing }: IWanted,
		move: TMatrix | null,
		scale = 1,
	) => {
		if (!last) {
			return;
		}

		// Moved, it stays inside the margin: the margin, its fill and the borders in it hold still.
		const page = { minX: 0, minY: 0, maxX: whole.width, maxY: whole.height };
		const { box, margin } = boxInsideMargin(page, move ? last.picture.settings.margin : 0);
		// The margin's fill covers the px along the pattern's edge.
		const edge = margin > 0 ? 1 : 0;
		const { x, y, scale: size } = placing;
		const was = last.placing;
		ctx.save();
		ctx.setTransform(size * scale, 0, 0, size * scale, x * scale, y * scale);
		const keepInside = () => {
			ctx.beginPath();
			ctx.rect(
				box.minX + edge,
				box.minY + edge,
				box.maxX - box.minX - edge * 2,
				box.maxY - box.minY - edge * 2,
			);
			ctx.clip();
		};
		keepInside();

		if (move) {
			ctx.transform(...move);
			// Nor does its own margin come in with it.
			keepInside();
		}

		// What was drawn last, from the canvas's px to the picture's own.
		ctx.transform(1 / was.scale, 0, 0, 1 / was.scale, -was.x / was.scale, -was.y / was.scale);
		ctx.drawImage(last.canvas, 0, 0);
		ctx.restore();
	};
	const keyOf = ({ kind, variant, coloring }: TSettings, what: string) =>
		`${kind} ${variant} ${coloring} ${what}`;

	/** The real one has come: was the one before nearer to it moved, or as it was? */
	const judge = (wanted: IWanted) => {
		const { canvas, drawn, whole } = wanted;
		const change = last && moveBetween(last.picture.settings, drawn.settings, whole);

		if (!change?.isTelling) {
			return;
		}

		const small = document.createElement("canvas");
		const scale = COMPARED_WIDTH / canvas.width;
		small.width = COMPARED_WIDTH;
		small.height = Math.max(Math.round(canvas.height * scale), 1);
		const ctx = small.getContext("2d", { willReadFrequently: true });

		if (!ctx) {
			return;
		}

		ctx.imageSmoothingQuality = "high";
		const seen = (draw: () => void) => {
			ctx.clearRect(0, 0, small.width, small.height);
			draw();

			return ctx.getImageData(0, 0, small.width, small.height).data;
		};
		// Made small as the others are, to the same part of a px, so what holds still is no difference.
		const real = seen(() => {
			ctx.save();
			ctx.setTransform(scale, 0, 0, scale, 0, 0);
			ctx.drawImage(canvas, 0, 0);
			ctx.restore();
		});
		const still = apart(
			real,
			seen(() => put(ctx, wanted, null, scale)),
		);
		const tried = change.moves.map(({ about: by, move }) => ({
			by,
			far: apart(
				real,
				seen(() => {
					put(ctx, wanted, null, scale);
					put(ctx, wanted, move, scale);
				}),
			),
		}));
		const nearest = tried.reduce((best, one) => (one.far < best.far ? one : best));
		known.set(keyOf(drawn.settings, change.what), nearest.far < still * NEARER ? nearest.by : null);
	};

	return {
		/** After each drawing and each change, while the pattern is dragged on its picture. */
		follow: (wanted: IWanted, now = performance.now()) => {
			const { canvas, picture, drawn, placing, whole } = wanted;
			const isAnother = last?.picture !== drawn;
			const isElsewhere =
				last?.placing.x !== placing.x ||
				last.placing.y !== placing.y ||
				last.placing.scale !== placing.scale;

			if (!last) {
				lateSince = now;
			}

			if (isAnother) {
				// One that comes in time needs no standing in for.
				if (
					now - lateSince > LATE_MS &&
					last &&
					last.picture.width === drawn.width &&
					last.picture.height === drawn.height
				) {
					judge(wanted);
				}
			}

			if (isAnother || (isElsewhere && picture === drawn)) {
				const kept = last?.canvas ?? document.createElement("canvas");
				kept.width = canvas.width;
				kept.height = canvas.height;
				kept.getContext("2d")?.drawImage(canvas, 0, 0);
				last = { canvas: kept, picture: drawn, placing };
			}

			if (picture === drawn) {
				lateSince = now;

				return;
			}

			const change = moveBetween(drawn.settings, picture.settings, whole);
			const key = change && keyOf(drawn.settings, change.what);

			if (key && known.has(key) && !held.has(key)) {
				held.set(key, known.get(key) ?? null);
			}

			const by = key && held.get(key);
			const move = change?.isSure
				? change.moves[0].move
				: change?.moves.find((one) => one.about === by)?.move;
			const ctx = canvas.getContext("2d");

			if (!move || !ctx || (!change?.isSure && now - lateSince < LATE_MS)) {
				return;
			}

			// Itself under it, for what it no longer reaches.
			put(ctx, wanted, null);
			put(ctx, wanted, move);
		},
		/** Nothing is dragged any more. */
		stop: () => {
			last = null;
			held.clear();
		},
	};
};

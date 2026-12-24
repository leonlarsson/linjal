import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";

import type { ISize } from "#/doc/artboard";
import type { IDrawnLine } from "#/editor/drawnLines";
import { heatOfLines, type ILineLook, quickOf } from "#/editor/linesHeat";
import { pictureAcross } from "#/editor/patternLink";
import type { IStartPattern } from "#/editor/startPatterns";
import { IDENTITY, type TVec } from "#/lib/math";
import { type IInkLook, inkOn, type TInk } from "#/render/ink";
import { nextToken, stageHands } from "#/render/patternStage";

import { IconButton } from "../kit";

import { LoopPicture } from "./LoopPicture";
import { PatternTile, tileColorsOf } from "./PatternTile";
import type { ILineEcho } from "./useDrawnLines";
import { useSizeOf } from "./useSizeOf";

import styles from "./PatternTile.module.css";

/** The most pixels a pattern is drawn with: on a very large screen it's a little softer. */
const MOST_PIXELS = 3.6e6;
/** Where the page draws for itself, the whole waits until nobody has touched it this long, in ms. */
const WAITS_FOR_QUIET = 1600;
/** When whoever draws the patterns is got ready, after the page has shown and settled, in ms. */
const GETS_READY_AFTER = 2500;

const STILLS = import.meta.glob<string>("./pictures/moving/*.webp", {
	eager: true,
	import: "default",
});
const LOOPS = import.meta.glob<string>("./pictures/moving/*.mp4", {
	eager: true,
	import: "default",
});

const onPage = ([x, y]: TVec, { width, height }: ISize): TVec => [
	width / 2 + x * height,
	height / 2 + y * height,
];

interface IGrowingPatternTileProps {
	ref?: Ref<ILineEcho>;
	piece: IStartPattern;
	/** Its loop plays; one thing on the page moves at a time. */
	isMoving: boolean;
	/** What moves by itself on the page can be paused here; null while nothing would. */
	pause: { isPaused: boolean; onChange: (isPaused: boolean) => void } | null;
	/** What lines become in it, once there are any. */
	look: ILineLook;
	lines: IDrawnLine[];
	colors: string[];
	/** There's a place to draw beside it, so a line may come any moment. */
	awaitsLines: boolean;
}

/**
 * The large tile: a pattern that moves, or, once a line is drawn beside it, that line as it's
 * drawn and then the pattern that grows out of it. The one that moves is a ready-made loop, and
 * the growing is done away from the page, so neither costs it anything.
 */
export const GrowingPatternTile = ({
	ref,
	piece,
	isMoving,
	pause,
	look,
	lines,
	colors,
	awaitsLines,
}: IGrowingPatternTileProps) => {
	const place = useRef<HTMLSpanElement>(null);
	const stage = useRef<HTMLSpanElement>(null);
	const inkCanvas = useRef<HTMLCanvasElement>(null);
	const ink = useRef<TInk | null>(null);
	const size = useSizeOf(place);
	const [isDrawing, setDrawing] = useState(false);
	/** The pattern has come onto its canvas. */
	const [hasGrown, setGrown] = useState(false);
	/** Until the whole of a pattern is asked for. */
	const whole = useRef(0);
	const hasLines = lines.length > 0;
	const settings =
		size && hasLines
			? heatOfLines(
					lines.map((line) => line.drawnAs.map((spot) => onPage(spot, size))),
					size,
					look,
					colors,
				)
			: null;
	const picture = settings && size ? pictureAcross(settings, size) : null;

	/** The canvas it grows on: made as it's first needed, since a canvas is handed over once and for all. */
	const hasStage = useRef(false);
	const handOverStage = () => {
		if (hasStage.current || !stage.current) {
			return hasStage.current;
		}
		const canvas = document.createElement("canvas");
		// An older browser has nothing to hand over: the line stays a line there.
		if ("transferControlToOffscreen" in canvas) {
			stage.current.replaceChildren(canvas);
			stageHands().growing.ask({ kind: "canvas", canvas: canvas.transferControlToOffscreen() });
			hasStage.current = true;
		}
		return hasStage.current;
	};
	useEffect(
		() => () => {
			hasStage.current = false;
		},
		[],
	);

	useImperativeHandle(ref, () => ({
		begin: () => {
			window.clearTimeout(whole.current);
			handOverStage();
			setDrawing(true);
			const height = size?.height ?? 700;
			const lightest = colors[colors.length - 1];
			const inkLook: IInkLook = {
				colors: [lightest, lightest],
				middle: [0, 0],
				reach: height,
				width: Math.max(height * 0.0062, 2),
				copies: [IDENTITY],
			};
			ink.current ??= inkCanvas.current && inkOn(inkCanvas.current);
			ink.current?.clear();
			ink.current?.begin(inkLook);
		},
		add: (spots) => {
			if (size) {
				ink.current?.add(spots.map((spot) => onPage(spot, size)));
			}
		},
		drop: () => {
			setDrawing(false);
			ink.current?.clear();
		},
	}));

	useEffect(() => {
		if (!awaitsLines) {
			return;
		}
		// A small one nobody sees: whoever makes them has the code ready when the first line comes.
		const timer = window.setTimeout(() => {
			const small = { width: 90, height: 90 };
			const across = Array.from({ length: 12 }, (_, i): TVec => [i * 8, 45]);
			const made = pictureAcross(heatOfLines([across], small, look, colors), small);
			const { growing, pictures } = stageHands();
			for (const hand of new Set([growing, pictures])) {
				hand.ask({ kind: "still", token: nextToken(), picture: made, width: 90 });
			}
		}, GETS_READY_AFTER);
		return () => window.clearTimeout(timer);
	}, [awaitsLines]);

	/** What the canvas was last asked to show. */
	const shownAs = useRef<{ lines: IDrawnLine[]; size: ISize; colors: string[] } | null>(null);
	/** The line the pattern last grew out of, so it grows once and changes at once after. */
	const grownFrom = useRef(-1);
	useEffect(() => {
		if (!size || !picture || !settings) {
			grownFrom.current = -1;
			setGrown(false);
			if (hasStage.current) {
				stageHands().growing.ask({ kind: "clear", token: nextToken() });
			}
			return;
		}
		if (!handOverStage()) {
			return;
		}
		const { growing, pictures } = stageHands();
		const newest = lines[lines.length - 1];
		const isNew = newest.id > grownFrom.current;
		grownFrom.current = Math.max(grownFrom.current, newest.id);
		const ratio = Math.min(
			window.devicePixelRatio || 1,
			2,
			Math.sqrt(MOST_PIXELS / (size.width * size.height)),
		);
		let isStale = false;
		const token = nextToken();
		const before = shownAs.current;
		shownAs.current = { lines, size, colors };
		const quick = quickOf(settings);
		const isSame = before?.lines === lines && before.size === size;
		growing.ask(
			{
				...{ kind: "grow", token, ratio, isOverLast: hasGrown, isQuick: quick !== null },
				picture: quick ? pictureAcross(quick, size) : picture,
				recolor: isSame && hasGrown ? { from: before.colors, to: colors } : null,
				line: isNew ? newest.drawnAs.map((spot) => onPage(spot, size)) : null,
			},
			() => {
				if (!isStale) {
					ink.current?.clear();
					setDrawing(false);
					setGrown(true);
				}
			},
		);
		const wholeToken = nextToken();
		if (quick) {
			// The whole of it, made meanwhile by the other hand.
			const askWhole = () =>
				pictures.ask(
					{ kind: "still", token: wholeToken, picture, width: size.width * ratio },
					(reply) => {
						if (reply.kind !== "done" || !reply.bitmap) {
							return;
						}
						if (isStale) {
							reply.bitmap.close();
						} else {
							growing.ask({ kind: "fine", token, bitmap: reply.bitmap });
						}
					},
				);
			window.clearTimeout(whole.current);
			whole.current = window.setTimeout(askWhole, pictures.isPage() ? WAITS_FOR_QUIET : 0);
		}
		return () => {
			isStale = true;
			window.clearTimeout(whole.current);
			pictures.drop(wholeToken);
		};
	}, [lines, look, colors, size]);

	const isOwn = isDrawing || hasLines;
	const { ground, ink: nameInk } = isOwn ? tileColorsOf(colors) : piece;
	const file = `./pictures/moving/${piece.id}`;
	return (
		<PatternTile
			placeRef={place}
			isLarge
			name={isOwn ? `Heat map, ${look.name}` : piece.kind}
			ground={ground}
			ink={nameInk}
			picture={() => picture ?? piece.picture()}
			corner={
				pause && (
					<IconButton
						icon={pause.isPaused ? "play" : "pause"}
						label={pause.isPaused ? "Play" : "Pause"}
						onClick={() => pause.onChange(!pause.isPaused)}
					/>
				)
			}
		>
			<LoopPicture
				picture={STILLS[`${file}.webp`]}
				loop={isMoving ? LOOPS[`${file}.mp4`] : undefined}
				ground={piece.ground}
				plays="always"
				isFirst
			/>

			<span
				className={styles.own}
				data-shown={isOwn || undefined}
				data-grown={(hasLines && hasGrown) || undefined}
			>
				<span ref={stage} className={styles.stage} />

				<canvas ref={inkCanvas} className={styles.ink} />
			</span>
		</PatternTile>
	);
};

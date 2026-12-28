import { useEffect, useMemo, useRef, useState } from "react";

import type { IDrawnLine } from "#/editor/patterns/drawnLines";
import { heatOfLines, type ILineLook } from "#/editor/patterns/linesHeat";
import { pictureAcross } from "#/editor/patterns/patternLink";
import type { IStartPattern } from "#/editor/patterns/startPatterns";
import type { TVec } from "#/lib/math";
import { nextToken, stageHands } from "#/render/playing/patternStage";

import { PatternTile, tileColorsOf } from "./PatternTile";
import { useSizeOf } from "./useSizeOf";

import styles from "./PatternTile.module.css";

/** How tall the picture is that a line's pattern is made for, whatever size it's shown at, in px. */
const MADE_FOR = 720;

const STILLS = import.meta.glob<string>("./pictures/still/*.webp", {
	eager: true,
	import: "default",
});

interface IStillPatternTileProps {
	piece: IStartPattern;
	/** What lines become in it, once there are any. */
	look: ILineLook;
	lines: IDrawnLine[];
	colors: string[];
}

/** A pattern that stands still, or the one that lines someone drew make in this tile's own look. */
export const StillPatternTile = ({ piece, look, lines, colors }: IStillPatternTileProps) => {
	const place = useRef<HTMLSpanElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const size = useSizeOf(place);
	const [isMade, setMade] = useState(false);
	const picture = useMemo(() => {
		if (!size || lines.length === 0) {
			return null;
		}

		const made = { width: Math.round((MADE_FOR * size.width) / size.height), height: MADE_FOR };
		const onPicture = ([x, y]: TVec): TVec => [
			made.width / 2 + x * made.height,
			made.height / 2 + y * made.height,
		];

		return pictureAcross(
			heatOfLines(
				lines.map((line) => line.drawnAs.map(onPicture)),
				made,
				look,
				colors,
			),
			made,
		);
	}, [lines, size, look, colors]);
	useEffect(() => {
		if (!picture || !size) {
			setMade(false);

			return;
		}

		let isStale = false;
		const token = nextToken();
		const { pictures } = stageHands();
		pictures.ask(
			{
				...{ kind: "still", token, picture },
				width: size.width * Math.min(window.devicePixelRatio || 1, 2),
			},
			(reply) => {
				const element = canvas.current;

				if (reply.kind !== "done" || !reply.bitmap) {
					return;
				}

				if (isStale || !element) {
					reply.bitmap.close();

					return;
				}

				// A canvas isn't given its picture's size with it, and is fitted by its own.
				element.width = reply.bitmap.width;
				element.height = reply.bitmap.height;
				element.getContext("bitmaprenderer")?.transferFromImageBitmap(reply.bitmap);
				setMade(true);
			},
		);

		return () => {
			isStale = true;
			pictures.drop(token);
		};
	}, [picture]);
	const shown = isMade ? tileColorsOf(colors) : piece;

	return (
		<PatternTile
			placeRef={place}
			name={isMade ? `Heat map, ${look.name}` : piece.kind}
			ground={shown.ground}
			ink={shown.ink}
			picture={() => (isMade && picture ? picture : piece.picture())}
		>
			<img
				className={styles.piece}
				src={STILLS[`./pictures/still/${piece.id}-${piece.seed}.webp`]}
				alt=""
				decoding="async"
				draggable={false}
				style={{ objectPosition: `${piece.position}% 50%` }}
			/>

			<canvas ref={canvas} className={styles.made} data-shown={isMade || undefined} />
		</PatternTile>
	);
};

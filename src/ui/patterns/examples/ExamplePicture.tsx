import { type ReactNode, useEffect, useRef } from "react";

import { altOfExample } from "#/editor/examples/exampleWords";
import { type IPatternExample, pictureOfExample } from "#/editor/examples/patternExamples";
import { tileOfExample } from "#/editor/patterns/pageFiles";
import type { IPatternPicture } from "#/editor/patterns/patternLink";
import { FULL_HD } from "#/lib/size";
import { drawDisplayList } from "#/render/canvas/drawCanvas";
import { usePatternList } from "#/render/playing/usePatternList";
import { Icon } from "#/ui/kit";

import { usePatternPlayback } from "../usePatternPlayback";

import styles from "./ExamplePicture.module.css";

/** How wide a playing example is drawn: as fine as its still picture. */
const PLAYED_WIDTH = 640;

/**
 * An example's loop, played over its still picture.
 * Everything in it is made by workers, which are there only while this is.
 * One is mounted for the tile that plays, never for a list of them.
 */
const PlayingPicture = ({
	example,
	opensAt,
}: Required<Pick<IExamplePictureProps, "example" | "opensAt">>) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const picture = useRef<IPatternPicture>(null);
	picture.current ??= pictureOfExample(example);
	const { shownPicture, loop, setPlaying } = usePatternPlayback(
		picture.current,
		opensAt * example.seconds,
	);
	const list = usePatternList(shownPicture, loop, { waits: true });
	// From where the still picture is, once its first frame is made, so it moves on from that.
	const isReady = list !== null;
	useEffect(() => {
		if (isReady) {
			setPlaying(true);
		}
	}, [isReady]);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");

		if (ctx && list) {
			const scale = PLAYED_WIDTH / list.width;
			drawDisplayList(ctx, list, [scale, 0, 0, scale, 0, 0], {
				clipsToArtboard: true,
				inkCare: "shown",
			});
		}
	}, [list]);

	return (
		<canvas
			ref={canvas}
			className={styles.playing}
			data-playing={isReady || undefined}
			width={PLAYED_WIDTH}
			height={(PLAYED_WIDTH * FULL_HD.height) / FULL_HD.width}
		/>
	);
};

interface IStillPictureProps {
	/** A ready-made picture's address: nothing here is drawn for one that's still. */
	file: string;
	/** Its first color, shown until the picture is there. */
	groundColor: string;
	/** What it's of. What it lies in names itself, so only a search for pictures reads it. */
	alt?: string;
	children?: ReactNode;
}

/** A pattern as a small picture, as wide as the box it's in, fetched once it's near. */
export const StillPicture = ({ file, groundColor, alt = "", children }: IStillPictureProps) => (
	<span className={styles.picture} style={{ background: groundColor }}>
		<img
			className={styles.image}
			src={file}
			alt={alt}
			loading="lazy"
			decoding="async"
			draggable={false}
		/>

		{children}
	</span>
);

interface IExamplePictureProps {
	example: IPatternExample;
	isPlaying?: boolean;
	/** How far into its loop it starts to play, from 0 to 1. */
	opensAt?: number;
	saysLength?: boolean;
	/** The mark of one that moves; none where it never plays. */
	hasMark?: boolean;
	/** Whether a search for pictures finds it: on a page that's there to be found. */
	hasAlt?: boolean;
}

/** An example's name for a screen reader, which says what the picture's mark shows. */
export const saidOfExample = ({ name, kindName, seconds }: IPatternExample) =>
	[name, kindName, seconds > 0 && `moves, a loop of ${seconds} seconds`].filter(Boolean).join(", ");

/** An example's picture, its first color until it's there, with a mark on one that moves. */
export const ExamplePicture = ({
	example,
	isPlaying = false,
	opensAt = 0,
	saysLength = false,
	hasMark = true,
	hasAlt = false,
}: IExamplePictureProps) => (
	<StillPicture
		file={tileOfExample(example)}
		groundColor={example.groundColor}
		alt={hasAlt ? altOfExample({ ...example, colors: example.settings.colors }) : undefined}
	>
		{isPlaying && <PlayingPicture example={example} opensAt={opensAt} />}

		{hasMark && example.seconds > 0 && (
			<span className={styles.mark} aria-hidden>
				<Icon name="play" size={10} />

				{saysLength && <span>{example.seconds} s</span>}
			</span>
		)}
	</StillPicture>
);

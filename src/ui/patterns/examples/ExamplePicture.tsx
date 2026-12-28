import { type ReactNode, useEffect, useRef } from "react";

import { settingsAt } from "#/doc/patterns/motion/patternMotion";
import { type IPatternExample, pictureOfExample } from "#/editor/examples/patternExamples";
import type { IPatternPicture } from "#/editor/patterns/patternLink";
import { FULL_HD } from "#/lib/size";
import { drawDisplayList } from "#/render/canvas/drawCanvas";
import { usePatternPicture, usePicturesWaiting } from "#/render/pictures/usePatternPicture";
import { usePatternList } from "#/render/playing/usePatternList";
import { Icon } from "#/ui/kit";

import { usePatternPlayback } from "../usePatternPlayback";

import styles from "./ExamplePicture.module.css";

/** How wide a playing example is drawn: as fine as its still picture. */
const PLAYED_WIDTH = 640;

/**
 * An example's loop, played over its still picture. Everything in it is made by workers, which
 * are there only while this is: one is mounted for the tile that plays, never for a list of them.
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
	const list = usePatternList(shownPicture, loop, { waits: true, rests: usePicturesWaiting() });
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
			drawDisplayList(ctx, list, [scale, 0, 0, scale, 0, 0], { clipsToArtboard: true });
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
	/** What the picture is kept by for the visit: two of the same are made once. */
	id: string;
	pictureOf: () => IPatternPicture;
	/** Its first color, shown until it's made. */
	groundColor: string;
	/** In view: only then is it asked for, or held on to by the page. */
	isNear: boolean;
	/** What lies over it. */
	children?: ReactNode;
}

const MadePicture = ({ id, pictureOf }: Pick<IStillPictureProps, "id" | "pictureOf">) => {
	const address = usePatternPicture(id, pictureOf);

	return address && <img className={styles.image} src={address} alt="" draggable={false} />;
};

/** A pattern as a small picture, as wide as the box it's in, made once it's near. */
export const StillPicture = ({
	id,
	pictureOf,
	groundColor,
	isNear,
	children,
}: IStillPictureProps) => (
	<span className={styles.picture} style={{ background: groundColor }}>
		{isNear && <MadePicture id={id} pictureOf={pictureOf} />}

		{children}
	</span>
);

interface IExamplePictureProps {
	example: IPatternExample;
	/** In view: only then is its picture asked for, or held on to by the page. */
	isNear: boolean;
	isPlaying?: boolean;
	/** How far into its loop it's shown and starts to play, from 0 to 1. */
	opensAt?: number;
	/** The mark of one that moves says how long its loop is, where there's room for it. */
	saysLength?: boolean;
	/** The mark of one that moves; none where it never plays. */
	hasMark?: boolean;
}

/** An example's picture as it is so far into its loop, which is all of one that's still. */
const stillOfExample = (example: IPatternExample, opensAt: number): IPatternPicture => ({
	...pictureOfExample(example),
	settings: settingsAt(example.settings, example.motion, opensAt * example.motion.duration),
	motion: undefined,
});

/** An example's name for a screen reader, which says what the picture's mark shows. */
export const saidOfExample = ({ name, kindName, seconds }: IPatternExample) =>
	[name, kindName, seconds > 0 && `moves, a loop of ${seconds} seconds`].filter(Boolean).join(", ");

/** An example's picture, its first color until it's made, with a mark on one that moves. */
export const ExamplePicture = ({
	example,
	isNear,
	isPlaying = false,
	opensAt = 0,
	saysLength = false,
	hasMark = true,
}: IExamplePictureProps) => (
	<StillPicture
		id={`example ${example.id} ${opensAt}`}
		pictureOf={() => stillOfExample(example, opensAt)}
		groundColor={example.groundColor}
		isNear={isNear}
	>
		{isNear && isPlaying && <PlayingPicture example={example} opensAt={opensAt} />}

		{hasMark && example.seconds > 0 && (
			<span className={styles.mark} aria-hidden>
				<Icon name="play" size={10} />

				{saysLength && <span>{example.seconds} s</span>}
			</span>
		)}
	</StillPicture>
);

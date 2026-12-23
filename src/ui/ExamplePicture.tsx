import { useEffect, useRef } from "react";

import { EXAMPLE_SIZE, type IPatternExample } from "#/editor/patternExamples";
import { DEFAULT_GRID, type IPatternPicture } from "#/editor/patternLink";
import { drawDisplayList } from "#/render/drawCanvas";
import { usePatternList } from "#/render/usePatternList";
import { usePatternPicture } from "#/render/usePatternPicture";

import { Icon } from "./kit";
import { usePatternPlayback } from "./usePatternPlayback";

import styles from "./ExamplePicture.module.css";

/** How wide a playing example is drawn: as fine as its still picture. */
const PLAYED_WIDTH = 640;

/** An example as a picture on the patterns page: its settings and motion at the size it's made for. */
export const pictureOfExample = (example: IPatternExample): IPatternPicture => ({
	settings: example.settings,
	motion: example.motion,
	grid: DEFAULT_GRID,
	...EXAMPLE_SIZE,
});

/**
 * An example's loop, played over its still picture. Everything in it is made by workers, which
 * are there only while this is: one is mounted for the tile that plays, never for a list of them.
 */
const PlayingPicture = ({ example }: { example: IPatternExample }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const picture = useRef<IPatternPicture>(null);
	picture.current ??= pictureOfExample(example);
	const { shownPicture, loop, setPlaying } = usePatternPlayback(picture.current);
	const list = usePatternList(shownPicture, loop, { waits: true });
	// From the loop's start once its first frame is made, so it moves on from the still picture.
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
			height={(PLAYED_WIDTH * EXAMPLE_SIZE.height) / EXAMPLE_SIZE.width}
		/>
	);
};

/** Its still picture, asked for as soon as this is there, which it is only in view. */
const StillPicture = ({ example }: { example: IPatternExample }) => {
	const address = usePatternPicture(`example ${example.id}`, () => ({
		...pictureOfExample(example),
		motion: undefined,
	}));
	return address && <img className={styles.image} src={address} alt="" draggable={false} />;
};

interface IExamplePictureProps {
	example: IPatternExample;
	/** In view: only then is its picture asked for, or held on to by the page. */
	isNear: boolean;
	isPlaying?: boolean;
	/** The mark of one that moves says how long its loop is, where there's room for it. */
	saysLength?: boolean;
}

/** An example's name for a screen reader, which says what the picture's mark shows. */
export const saidOfExample = ({ name, kindName, seconds }: IPatternExample) =>
	[name, kindName, seconds > 0 && `moves, a loop of ${seconds} seconds`].filter(Boolean).join(", ");

/** An example's picture, its first color until it's made, with a mark on one that moves. */
export const ExamplePicture = ({
	example,
	isNear,
	isPlaying = false,
	saysLength = false,
}: IExamplePictureProps) => (
	<span className={styles.picture} style={{ background: example.groundColor }}>
		{isNear && <StillPicture example={example} />}

		{isNear && isPlaying && <PlayingPicture example={example} />}

		{example.seconds > 0 && (
			<span className={styles.mark} aria-hidden>
				<Icon name="play" size={10} />

				{saysLength && <span>{example.seconds} s</span>}
			</span>
		)}
	</span>
);

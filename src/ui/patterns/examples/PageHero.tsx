import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { pictureOfExample } from "#/editor/examples/patternExamples";
import type { IShownExample } from "#/editor/patterns/kindShowcase";
import { TOP_WIDTHS, type TTopWidth } from "#/editor/patterns/pageFiles";
import { drawDisplayList } from "#/render/canvas/drawCanvas";
import { usePatternList } from "#/render/playing/usePatternList";
import { Button } from "#/ui/kit";
import { useIsSeen } from "#/ui/shell/useIsNear";

import { usePatternPlayback } from "../usePatternPlayback";

import styles from "./KindPage.module.css";

const FINEST = 2;
const WIDEST_DRAWN = 2880;

/** Where along a box's side the picture starts so its focus is as near the middle as it can be. */
const startOf = (box: number, drawn: number, focus: number) =>
	Math.min(Math.max(box / 2 - drawn * focus, box - drawn), 0);

interface IPageHeroProps {
	shown: IShownExample;
	/** Its ready-made picture, so wide. */
	fileOf: (width: TTopWidth) => string;
	alt: string;
	/** Puts the picture in the link it is. */
	children: (picture: ReactNode) => ReactNode;
}

/** What's large at the top, as a file: it's there before any script is, and nothing is drawn for it. */
const LargeStill = ({ shown, fileOf, alt }: Pick<IPageHeroProps, "shown" | "fileOf" | "alt">) => {
	const [x, y] = shown.focus ?? [0.5, 0.5];

	return (
		<img
			className={styles.still}
			style={{ "--focus-x": x, "--focus-y": y } as CSSProperties}
			srcSet={TOP_WIDTHS.map((width) => `${fileOf(width)} ${width}w`).join(", ")}
			// A narrow window shows it cut at the sides, larger than the window is wide.
			sizes="(max-width: 600px) 150vw, 100vw"
			src={fileOf(TOP_WIDTHS[0])}
			alt={alt}
			fetchPriority="high"
			draggable={false}
		/>
	);
};

interface ILargePictureProps {
	shown: IShownExample;
	isPlaying: boolean;
}

/** The same as it moves, drawn over the still one: there only once Play has been pressed. */
const LargePicture = ({ shown, isPlaying }: ILargePictureProps) => {
	const { example, opensAt = 0, focus = [0.5, 0.5] } = shown;
	const canvas = useRef<HTMLCanvasElement>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const { shownPicture, loop, setPlaying } = usePatternPlayback(picture, opensAt * example.seconds);
	// It holds still where it opens until that's drawn, which is all that's made until then.
	const [isDrawn, setDrawn] = useState(false);
	const moves = isPlaying && isDrawn;
	const list = usePatternList(shownPicture, loop, { waits: true, rests: !moves });
	useEffect(() => setDrawn(list !== null), [list !== null]);
	useEffect(() => setPlaying(moves), [moves]);
	useEffect(() => {
		const box = canvas.current;

		if (!box) {
			return;
		}

		const observer = new ResizeObserver(([{ contentRect }]) => {
			const { width, height } = contentRect;
			const scale = Math.min(window.devicePixelRatio, FINEST, WIDEST_DRAWN / width);
			setSize({ width: Math.round(width * scale), height: Math.round(height * scale) });
		});
		observer.observe(box);

		return () => observer.disconnect();
	}, []);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");

		if (ctx && list && size.width > 0) {
			const scale = Math.max(size.width / list.width, size.height / list.height);
			const left = startOf(size.width, list.width * scale, focus[0]);
			const top = startOf(size.height, list.height * scale, focus[1]);
			drawDisplayList(ctx, list, [scale, 0, 0, scale, left, top], {
				clipsToArtboard: true,
				inkCare: moves ? "quick" : "shown",
			});
		}
	}, [list, size, moves]);

	return (
		<canvas
			ref={canvas}
			className={styles.live}
			data-drawn={list !== null || undefined}
			width={size.width}
			height={size.height}
		/>
	);
};

/** The picture across the top of a page about patterns, a link by itself, with Play where it moves. */
export const PageHero = ({ shown, fileOf, alt, children }: IPageHeroProps) => {
	const [isOn, setOn] = useState(false);
	const [hasPlayed, setHasPlayed] = useState(false);
	const hero = useRef<HTMLDivElement>(null);
	const isSeen = useIsSeen(hero);
	const moves = shown.example.seconds > 0;
	// It's still until Play is pressed, however quick the computer. Then it plays while it's seen.
	const isPlaying = moves && isOn && isSeen;

	return (
		<div ref={hero} className={styles.hero} style={{ background: shown.example.groundColor }}>
			{children(
				<>
					<LargeStill shown={shown} fileOf={fileOf} alt={alt} />

					{hasPlayed && <LargePicture shown={shown} isPlaying={isPlaying} />}
				</>,
			)}

			{moves && (
				<div className={styles.play}>
					<Button
						icon={isOn ? "pause" : "play"}
						size="lg"
						onClick={() => {
							setOn(!isOn);
							setHasPlayed(true);
						}}
					>
						{isOn ? "Pause" : "Play"}
					</Button>
				</div>
			)}
		</div>
	);
};

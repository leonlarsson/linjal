import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

import type { IPatternPicture } from "#/editor/patterns/patternLink";
import { drawDisplayList } from "#/render/canvas/drawCanvas";
import { usePatternList } from "#/render/playing/usePatternList";

import { usePatternPlayback } from "../patterns/usePatternPlayback";

/** How wide the picture that plays is drawn at most, in pixels. */
const MOST_PLAYED = 1600;
/** How long its last frame takes to go once it's left, in ms. */
const LEAVES = 260;

type TPlayback = ReturnType<typeof usePatternPlayback>;

/** The loop, drawn over its still picture; its last frame melts away when that's left. */
const PlayedPicture = ({
	picture,
	loop,
	host,
	isHeld,
}: {
	picture: IPatternPicture;
	loop: TPlayback["loop"];
	host: HTMLElement;
	isHeld: boolean;
}) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const list = usePatternList(picture, loop, { waits: true, rests: isHeld });
	const width = Math.min(
		Math.round(host.getBoundingClientRect().width * window.devicePixelRatio),
		MOST_PLAYED,
	);
	const size = useRef(width);
	const height = Math.round((size.current * picture.height) / picture.width);
	useLayoutEffect(() => {
		const ctx = canvas.current?.getContext("2d");

		if (ctx && list) {
			const scale = size.current / list.width;
			drawDisplayList(ctx, list, [scale, 0, 0, scale, 0, 0], { clipsToArtboard: true });
		}
	}, [list]);
	useLayoutEffect(() => {
		const shown = canvas.current;

		return () => {
			const last = shown?.cloneNode() as HTMLCanvasElement | undefined;

			if (shown && last) {
				last.getContext("2d")?.drawImage(shown, 0, 0);
				host.append(last);
				const gone = () => last.remove();
				last
					.animate([{ opacity: 1 }, { opacity: 0 }], { duration: LEAVES, fill: "forwards" })
					.finished.then(gone, gone);
			}
		};
	}, [host]);

	return <canvas ref={canvas} width={size.current} height={height} />;
};

interface IExplorePlayerProps {
	picture: IPatternPicture;
	/** Where in the picture on the wall it plays. */
	host: () => HTMLElement | null | undefined;
	/** Something is in front of it, or it's on its way: it waits. */
	isHeld: boolean;
	onTime: (time: number) => void;
	/**
	 * Where in the page's bar its play bar goes. The bar itself isn't this one's, as it's there from
	 * wall to wall, and the keyboard stays where it is in it.
	 */
	slot: HTMLElement | null;
}

/** The pattern in the middle, played where it is once Play is pressed. Mounted for one alone. */
export const ExplorePlayer = ({ picture, host, isHeld, onTime, slot }: IExplorePlayerProps) => {
	const { shownPicture, loop, player, isPlaying, playhead, setHeld } = usePatternPlayback(picture);
	const isPlayed = useRef(false);
	isPlayed.current ||= isPlaying || playhead > 0;
	useEffect(() => setHeld(isHeld), [isHeld]);
	useEffect(() => onTime(playhead), [playhead]);
	const over = isPlayed.current ? host() : null;

	return (
		<>
			{slot && createPortal(player, slot)}

			{over &&
				createPortal(
					<PlayedPicture picture={shownPicture} loop={loop} host={over} isHeld={isHeld} />,
					over,
				)}
		</>
	);
};

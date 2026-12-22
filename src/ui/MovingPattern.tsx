import { useEffect, useRef, useState } from "react";

import type { IPatternPicture } from "#/editor/patternLink";
import { drawDisplayList } from "#/render/drawCanvas";
import { usePatternList } from "#/render/usePatternList";

import { usePatternPlayback } from "./usePatternPlayback";

interface IMovingPatternProps {
	/** What it draws. Keep it the same object from draw to draw, or its frames are made again. */
	picture: IPatternPicture;
	/** How wide it's drawn, in the canvas's own px: finer than it's shown, for sharp screens. */
	drawnWidth: number;
	className?: string;
	/** What it shows, where nothing beside it says so. */
	label?: string;
}

/** A moving pattern as a picture, playing by itself, or still where the system asks for less motion. */
export const MovingPattern = ({ picture, drawnWidth, className, label }: IMovingPatternProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const [playsAtOnce] = useState(
		() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
	);
	const { shownPicture, loop } = usePatternPlayback(picture, playsAtOnce);
	const list = usePatternList(shownPicture, loop);
	const scale = drawnWidth / picture.width;
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (ctx && list) {
			drawDisplayList(ctx, list, [scale, 0, 0, scale, 0, 0], { clipsToArtboard: true });
		}
	}, [list, scale]);
	return (
		<canvas
			ref={canvas}
			className={className}
			width={drawnWidth}
			height={Math.round(picture.height * scale)}
			role={label ? "img" : undefined}
			aria-label={label}
		/>
	);
};

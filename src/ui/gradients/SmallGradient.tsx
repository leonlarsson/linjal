import { useEffect, useRef, useState } from "react";

import type { TGaze } from "#/doc/gradients/gradientGaze";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { drawSmall } from "#/render/gradients/gradientStudio";

import { atRest } from "../shell/atRest";
import { useIsNear } from "../shell/useIsNear";

import styles from "./SmallGradient.module.css";

/** How long what it's a picture of rests before it's drawn anew, in ms. */
const DRAW_AFTER = 160;

interface ISmallGradientProps {
	gradient: TGradient;
	width?: number;
	height?: number;
	/** Where one with depth is looked at from. */
	gaze?: TGaze;
	/** How far round its loop it is, 0 to 1. */
	time?: number;
	/** What the beats of a song do to it just then. */
	swells?: number[];
	onDrawn?: () => void;
}

/** A small picture of a gradient, drawn once it's near what's seen. */
export const SmallGradient = ({
	gradient,
	width = 296,
	height = 184,
	gaze,
	time,
	swells,
	onDrawn,
}: ISmallGradientProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const isNear = useIsNear(canvas);
	const [isDrawn, setIsDrawn] = useState(false);
	const drawnOf = useRef("");
	const wanted = JSON.stringify(gradient);
	// In another size a canvas is empty again.
	const picture = JSON.stringify([wanted, width, height, time, swells]);
	useEffect(() => {
		const { current } = canvas;

		if (!current || !isNear || drawnOf.current === picture) {
			return;
		}

		let dropDrawing = () => {};
		const dropWait = atRest(
			() => {
				dropDrawing = drawSmall(current, JSON.parse(wanted) as TGradient, {
					gaze,
					time,
					swells,
					onDrawn: () => {
						drawnOf.current = picture;
						setIsDrawn(true);
						onDrawn?.();
					},
				});
			},
			drawnOf.current ? DRAW_AFTER : 0,
		);

		return () => {
			dropWait();
			dropDrawing();
		};
	}, [picture, isNear]);

	return (
		<canvas
			ref={canvas}
			className={styles.picture}
			width={width}
			height={height}
			data-drawn={isDrawn || undefined}
		/>
	);
};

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
	onDrawn?: () => void;
}

/** A small picture of a gradient, drawn once it's near what's seen. */
export const SmallGradient = ({
	gradient,
	width = 296,
	height = 184,
	gaze,
	onDrawn,
}: ISmallGradientProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const isNear = useIsNear(canvas);
	const [isDrawn, setIsDrawn] = useState(false);
	const drawnOf = useRef("");
	const wanted = JSON.stringify(gradient);
	useEffect(() => {
		const { current } = canvas;

		if (!current || !isNear || drawnOf.current === wanted) {
			return;
		}

		let dropDrawing = () => {};
		const dropWait = atRest(
			() => {
				dropDrawing = drawSmall(current, JSON.parse(wanted) as TGradient, {
					gaze,
					onDrawn: () => {
						drawnOf.current = wanted;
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
	}, [wanted, isNear]);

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

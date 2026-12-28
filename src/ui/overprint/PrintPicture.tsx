import { useLayoutEffect, useMemo, useRef } from "react";

import type { TOverprint } from "#/doc/print/overprint";
import { SMALL_PLATE, usePlates, useWholePrint } from "#/render/overprint/plates";
import { drawInks, drawPaper } from "#/render/overprint/printPicture";

import styles from "./PrintPicture.module.css";

/** How wide a small print is drawn, in pixels: about twice what it's shown at. */
const DRAWN = 150;

interface IPrintPictureProps {
	print: TOverprint;
	/** Whether its plates are drawn yet; off for one that's out of sight. */
	isNear?: boolean;
}

/** A whole print, small: a set of colors, one to start from, or a pattern in its ink. */
export const PrintPicture = ({ print, isNear = true }: IPrintPictureProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const prints = useMemo(() => [print], [print]);
	usePlates(prints, isNear ? SMALL_PLATE : 0);
	const shown = useWholePrint(print);
	const drawn = useRef<TOverprint | null>(null);
	useLayoutEffect(() => {
		const context = canvas.current?.getContext("2d");

		if (!canvas.current || !context || !shown || drawn.current === shown) {
			return;
		}

		drawn.current = shown;
		const scale = DRAWN / shown.width;
		canvas.current.width = DRAWN;
		canvas.current.height = Math.round(shown.height * scale);
		const place = { x: 0, y: 0, scale };
		drawPaper(context, shown, place);
		drawInks(context, shown, shown.inks, place, "small");
	});

	return (
		<canvas
			ref={canvas}
			className={styles.picture}
			style={{ aspectRatio: `${print.width} / ${print.height}` }}
		/>
	);
};

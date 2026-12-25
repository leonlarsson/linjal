import { useLayoutEffect, useRef } from "react";

import type { TSlice } from "#/doc/slice";
import { drawSlice, useSlicePictures } from "#/render/sliceDraw";

import styles from "./SliceTools.module.css";

/** How wide a small picture is drawn, in pixels: twice as wide as it's shown. */
const WIDTH = 200;

/** A small picture of a slice, for a tile it's picked by. */
export const SlicePicture = ({ slice }: { slice: TSlice }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const version = useSlicePictures();
	const { width, height } = slice;
	useLayoutEffect(() => {
		const context = canvas.current?.getContext("2d");
		if (context) {
			drawSlice(context, slice, { x: 0, y: 0, scale: WIDTH / width });
		}
	}, [slice, version, width]);
	return (
		<canvas
			ref={canvas}
			className={styles.picture}
			width={WIDTH}
			height={Math.round((WIDTH * height) / width)}
		/>
	);
};

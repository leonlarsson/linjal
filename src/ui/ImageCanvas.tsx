import { useLayoutEffect, useRef } from "react";

interface IImageCanvasProps {
	image: ImageBitmap | undefined;
	className: string;
}

/** A small picture made elsewhere, shown as it is; blank until there is one. */
export const ImageCanvas = ({ image, className }: IImageCanvasProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const shown = canvas.current;
		// One let go of since has no size, and what was drawn from it stays.
		if (!shown || !image || image.width === 0) {
			return;
		}
		shown.width = image.width;
		shown.height = image.height;
		shown.getContext("2d")?.drawImage(image, 0, 0);
	}, [image]);
	return <canvas ref={canvas} className={className} />;
};

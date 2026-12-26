import { frameAt } from "#/doc/pixels/frames";
import { usePixelPointer } from "#/editor/pixels/pointer";
import { useEditor } from "#/editor/store";

import { colorAt } from "./colorNames";
import { usePicture } from "./usePicture";

import styles from "./PixelReadout.module.css";

/** Which pixel the pointer is on, and its color by name. */
export const PixelReadout = () => {
	const spot = usePixelPointer((s) => s.spot);
	const { pixels } = usePicture();
	const frameId = useEditor((s) => frameAt(pixels, s.time, s.doc.animation.duration));
	if (!spot || spot[0] >= pixels.width || spot[1] >= pixels.height) {
		return null;
	}
	const color = colorAt(pixels, frameId, spot);
	return (
		<span className={styles.readout}>
			<span className={styles.place}>
				{spot[0]}, {spot[1]}
			</span>

			{color && <span className={styles.color} style={{ background: color.hex }} />}

			<span>{color ? `${color.name}, ${color.hex}` : "Empty"}</span>
		</span>
	);
};

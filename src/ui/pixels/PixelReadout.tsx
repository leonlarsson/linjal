import type { CSSProperties } from "react";

import { frameAt } from "#/doc/pixels/frames";
import { usePixelPointer } from "#/editor/pixels/pointer";
import { useEditor } from "#/editor/store/store";

import { Unseen } from "../kit";

import { colorAt } from "./colorNames";
import { usePicture } from "./usePicture";

import styles from "./PixelReadout.module.css";

/** Each character as wide as the next, in whichever font the interface has: a new value moves nothing. */
const Even = ({ text }: { text: string }) => (
	<>
		<span className={styles.even} aria-hidden="true">
			{[...text].map((letter, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: a letter is nothing but its place
				<span key={i}>{letter}</span>
			))}
		</span>

		<Unseen>{text}</Unseen>
	</>
);

/** Which pixel the pointer is on, and its color: the name last, since it's the one part of any length. */
export const PixelReadout = () => {
	const spot = usePixelPointer((s) => s.spot);
	const { pixels } = usePicture();
	const frameId = useEditor((s) => frameAt(pixels, s.time, s.doc.animation.duration));

	if (!spot || spot[0] >= pixels.width || spot[1] >= pixels.height) {
		return null;
	}

	const color = colorAt(pixels, frameId, spot);
	// Room for the picture's last pixel, a comma and a space.
	const digits = `${pixels.width - 1}${pixels.height - 1}`.length + 2;

	return (
		<span className={styles.readout}>
			<span className={styles.place} style={{ "--digits": digits } as CSSProperties}>
				<Even text={`${spot[0]}, ${spot[1]}`} />
			</span>

			<span className={styles.color} style={{ background: color?.hex }} data-empty={!color} />

			<span className={styles.hex}>{color && <Even text={color.hex} />}</span>

			<span className={styles.name}>{color?.name ?? "Empty"}</span>
		</span>
	);
};

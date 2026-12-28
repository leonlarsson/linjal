import { useState } from "react";

import { type IPatternMotionPreset } from "#/doc/patterns/motion/presetTypes";
import { useMotionPictures } from "#/render/pictures/useMotionPictures";

import { MotionPresets, presetsMoving } from "../patterns/settings/MotionPresets";
import { type IPatternMoves } from "../patterns/settings/MotionSettings";
import { useMediaQuery } from "../shell/useMediaQuery";

import { SHELF_ID } from "./shelves";

import styles from "./Shelves.module.css";

interface IMotionShelfProps {
	moves: IPatternMoves;
	pictureSize: { width: number; height: number };
}

/**
 * What can move the pattern in hand, each its icon over a small picture of the pattern, which plays it
 * while it's pointed at: switches, so several can move it at once.
 */
export const MotionShelf = ({ moves, pictureSize }: IMotionShelfProps) => {
	const [pointed, setPointed] = useState<IPatternMotionPreset | null>(null);
	const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
	const pictures = useMotionPictures(
		moves.base,
		pictureSize,
		presetsMoving(moves),
		isStill ? null : pointed,
	);

	return (
		<div id={SHELF_ID} className={styles.shelf}>
			<div className={`${styles.list} ${styles.looks} ${styles.motions}`}>
				<MotionPresets moves={moves} pictures={{ ...pictures, onPoint: setPointed }} />
			</div>
		</div>
	);
};

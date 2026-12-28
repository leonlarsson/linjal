import { useRef, useSyncExternalStore } from "react";

import type { TBlockLook } from "#/doc/pixels/block/blockKit";
import { onBlocks } from "#/doc/pixels/block/blockNews";
import type { TPixels } from "#/doc/pixels/schema";

import { useIsNear } from "../shell/useIsNear";

import { pictureOfBlock } from "./blockPictures";

import styles from "./Pixels.module.css";

interface IBlockPictureProps {
	look: TBlockLook;
	pixels: TPixels;
	/** The room it has each way, in px. */
	room?: number;
}

/** A block in a square, as large as whole pixels fit there; drawn once it's nearly in view. */
export const BlockPicture = ({ look, pixels, room = 64 }: IBlockPictureProps) => {
	const box = useRef<HTMLSpanElement>(null);
	const isNear = useIsNear(box);
	const find = () => (isNear ? pictureOfBlock(look, pixels) : null);
	const picture = useSyncExternalStore(onBlocks, find, () => null);
	const longest = picture ? Math.max(picture.width, picture.height) : 1;
	const scale = longest <= room ? Math.min(Math.floor(room / longest), 4) : room / longest;

	return (
		<span ref={box} className={styles.blockPicture} style={{ height: room + 8 }}>
			{picture && (
				<img
					src={picture.url}
					alt=""
					draggable={false}
					width={Math.round(picture.width * scale)}
					height={Math.round(picture.height * scale)}
					// A large one made smaller loses whole rows of pixels unless they're blended.
					data-smaller={scale < 1 || undefined}
				/>
			)}
		</span>
	);
};

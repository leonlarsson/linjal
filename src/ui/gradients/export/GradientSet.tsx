import type { CSSProperties } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { composedIn } from "#/editor/gradients/composed";
import { type ISize, sizeWords } from "#/lib/size";
import type { ISeenNow } from "#/render/gradients/liveGradient";

import { PictureTile } from "../../kit";
import { SIZES } from "../../patterns/page/sizes";
import { SmallGradient } from "../SmallGradient";

import styles from "./GradientSet.module.css";

/** The shapes a set can have, wide ones first. */
const SET = [
	"fourK",
	"ultrawide",
	"banner",
	"linkPreview",
	"square",
	"post",
	"tablet",
	"phone",
	"phoneTall",
];

export const SET_SIZES = SET.flatMap((id) => SIZES.filter(({ value }) => value === id));

/** How much there is of each picture here, in square pixels: as much of a wide one as of a tall one. */
const AREA = 13_000;

const smallOf = ({ width, height }: ISize) => {
	const scale = Math.sqrt(AREA / (width * height));

	return { width: Math.round(width * scale), height: Math.round(height * scale) };
};

interface IGradientSetProps {
	gradient: TGradient;
	seen: ISeenNow;
	picked: string[];
	onPick: (picked: string[]) => void;
	isBusy: boolean;
}

/** One gradient in many shapes, each to be left out or taken along. */
export const GradientSet = ({ gradient, seen, picked, onPick, isBusy }: IGradientSetProps) => (
	<fieldset className={styles.set} aria-label="Sizes" inert={isBusy}>
		{SET_SIZES.map((size) => {
			const isPicked = picked.includes(size.value);
			const small = smallOf(size);

			return (
				<div
					key={size.value}
					className={styles.one}
					style={{ "--wide": `${small.width}px` } as CSSProperties}
				>
					<PictureTile
						name={size.name}
						about={`${sizeWords(size)} px`}
						isPicked={isPicked}
						onPick={() =>
							onPick(isPicked ? picked.filter((id) => id !== size.value) : [...picked, size.value])
						}
					>
						<SmallGradient
							gradient={composedIn(seen.heard?.gradient ?? gradient, size)}
							time={seen.time}
							swells={seen.heard?.swells}
							width={small.width * 2}
							height={small.height * 2}
						/>
					</PictureTile>
				</div>
			);
		})}
	</fieldset>
);

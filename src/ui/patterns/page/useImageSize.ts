import { useState } from "react";

import { rememberChosenSize } from "#/editor/patterns/patternChoices";
import { type IPatternPicture, MOST_PICTURE_SIDE } from "#/editor/patterns/patternLink";
import { clamp } from "#/lib/math";

import { SIZES } from "./sizes";

export const LEAST_PICTURE_SIDE = 16;

const sideOf = (side: number) => clamp(Math.round(side), LEAST_PICTURE_SIDE, MOST_PICTURE_SIDE);

/** The picture's size: one of those with a name, or any width and height. */
export const useImageSize = (
	picture: IPatternPicture,
	setPicture: (picture: IPatternPicture) => void,
) => {
	const { width, height } = picture;
	const [isTyped, setIsTyped] = useState(false);
	const [keepsProportion, setKeepsProportion] = useState(false);
	const preset = isTyped
		? undefined
		: SIZES.find((size) => size.width === width && size.height === height);

	const choose = (size: { width: number; height: number }) => {
		rememberChosenSize(size);
		setPicture({ ...picture, ...size });
	};

	return {
		width,
		height,
		id: preset?.value ?? "custom",
		name: preset?.name ?? "Custom",
		isCustom: !preset,
		pick: (id: string) => {
			const size = SIZES.find(({ value }) => value === id);
			setIsTyped(id === "custom");

			if (size && id !== "custom") {
				choose({ width: size.width, height: size.height });
			}
		},
		type: (nextWidth: number, nextHeight: number) => {
			setIsTyped(true);
			choose({ width: sideOf(nextWidth), height: sideOf(nextHeight) });
		},
		/** Names it by its size again, for a picture that comes from elsewhere. */
		nameAgain: () => setIsTyped(false),
		keepsProportion,
		setKeepsProportion,
	};
};

export type TImageSize = ReturnType<typeof useImageSize>;

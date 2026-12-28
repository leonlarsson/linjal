import { useEffect, useRef, useState } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { cropOf, whyNoCrop } from "#/doc/patterns/shared/crop";
import type { TPatternView } from "#/editor/patterns/patternChoices";
import type { IPatternPicture } from "#/editor/patterns/patternLink";

import type { ICropping } from "../handles/CropOverlay";
import { usePictureHistory } from "../usePictureHistory";

import { withCropOf } from "./crop";

interface ICroppingProps {
	picture: IPatternPicture;
	setPicture: (picture: IPatternPicture) => void;
	/** Makes the steps since it began one step, or none. */
	endCrop: ReturnType<typeof usePictureHistory>["endCrop"];
	/** The pattern worked on: the one there is, or a tile's. */
	inHand: TPatternSettings;
	onChange: (settings: TPatternSettings) => void;
	tile: number | null;
	view: TPatternView;
	/** What it ends with when it changes: something being placed, or another page. */
	placingIn: string | null;
	isSimple: boolean;
	onHold: (isHeld: boolean) => void;
}

/** Cropping the pattern on the picture itself, until it's done or put back as it was. */
export const useCropping = ({
	picture,
	setPicture,
	endCrop,
	inHand,
	onChange,
	tile,
	view,
	placingIn,
	isSimple,
	onHold,
}: ICroppingProps) => {
	const { grid, settings } = picture;
	const [croppedFrom, setCroppedFrom] = useState<IPatternPicture | null>(null);
	const button = useRef<HTMLButtonElement>(null);
	const cropOff =
		!grid.enabled && view === "variations"
			? "Variations show six patterns at once. Pick One to crop yours."
			: grid.enabled && tile === null
				? "Click a pattern in the picture to crop it"
				: whyNoCrop(inHand);

	const stopCropping = () => {
		setCroppedFrom(null);
		onHold(false);
	};

	useEffect(() => {
		if (croppedFrom) {
			stopCropping();
		}
	}, [grid.enabled, tile, settings.kind, view, placingIn, isSimple, cropOff === null]);

	const cropping: ICropping | undefined =
		croppedFrom && !cropOff
			? {
					crop: inHand.crop,
					onChange: (crop) => onChange({ ...inHand, crop }),
					onDone: () => {
						endCrop(croppedFrom, true);
						stopCropping();
					},
					onCancel: () => {
						endCrop(croppedFrom, false, () => setPicture(withCropOf(croppedFrom, picture, tile)));
						stopCropping();
					},
				}
			: undefined;
	const isCropping = cropping !== undefined;
	const wasCropping = useRef(false);
	useEffect(() => {
		if (wasCropping.current && !isCropping && document.activeElement === document.body) {
			button.current?.focus({ preventScroll: true });
		}

		wasCropping.current = isCropping;
	}, [isCropping]);

	return {
		cropping,
		cropOff,
		crop: cropOff ? null : cropOf(inHand),
		cropButton: button,
		startCropping: () => {
			setCroppedFrom(picture);
			onHold(true);
		},
	};
};

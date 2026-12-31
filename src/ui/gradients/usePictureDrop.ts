import { useEffect, useRef } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { notify } from "#/editor/asking/toasts";
import { isTyping } from "#/editor/asking/typing";
import { gradientOfPicture } from "#/editor/gradients/fromPicture";

import { useFileDrop } from "../shell/useFileDrop";

export const notifyNoColors = () =>
	notify("No colors found in that file", "Try a PNG, a JPEG or a WebP picture.", "error");

const pictureAmong = (files: Iterable<File>) =>
	[...files].find(({ type }) => type.startsWith("image/"));

type TChange = (gradient: TGradient) => void;

/** Makes a gradient of a picture, or says why there's none in it. */
export const takePicture = async (
	picture: Blob | undefined,
	gradient: TGradient,
	onChange: TChange,
) => {
	const made = picture && (await gradientOfPicture(picture, gradient));

	if (made) {
		onChange(made);
	} else {
		notifyNoColors();
	}
};

/** Makes a gradient of a picture that's dropped on the page or pasted. */
export const usePictureDrop = (gradient: TGradient, onChange: TChange) => {
	const take = (picture: Blob | undefined) => takePicture(picture, gradient, onChange);
	const latest = useRef(take);
	useEffect(() => {
		latest.current = take;
	});
	useEffect(() => {
		const onPaste = (event: ClipboardEvent) => {
			const picture = pictureAmong(event.clipboardData?.files ?? []);

			if (picture && !isTyping(event.target)) {
				event.preventDefault();
				void latest.current(picture);
			}
		};
		window.addEventListener("paste", onPaste);

		return () => window.removeEventListener("paste", onPaste);
	}, []);

	return useFileDrop((files) => take(pictureAmong(files)));
};

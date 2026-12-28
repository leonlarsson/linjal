import { useLayoutEffect } from "react";

import { useLook } from "#/lib/look";

/** Dresses the interface for pixels while `isWorn`; what that takes is fetched the first time. */
export const usePixelLook = (isWorn: boolean) => {
	useLayoutEffect(() => {
		if (!isWorn) {
			return;
		}

		let isOver = false;
		const wear = async () => {
			const [{ default: pixelIcons }] = await Promise.all([
				import("./icons.json"),
				import("./pixelLook.css"),
			]);
			// The letters first, so nothing is laid out twice.
			await Promise.all([
				document.fonts.load('12px "Linjal Pixels"'),
				document.fonts.load('600 12px "Linjal Pixels"'),
			]);

			if (!isOver) {
				document.documentElement.dataset.look = "pixels";
				useLook.setState({ look: "pixels", pixelIcons });
			}
		};
		// Offline, say: the usual look does as well.
		wear().catch(() => undefined);

		return () => {
			isOver = true;
			delete document.documentElement.dataset.look;
			useLook.setState({ look: "usual" });
		};
	}, [isWorn]);
};

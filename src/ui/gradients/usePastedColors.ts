import { useEffect, useRef } from "react";

import { MOST_COLORS, type TGradient } from "#/doc/gradients/gradientSchema";
import { notify } from "#/editor/asking/toasts";
import { isTyping } from "#/editor/asking/typing";
import { type inGivenColors, withPastedColors } from "#/editor/gradients/givenColors";

/** Says what of the colors someone gave couldn't be taken. */
export const notifyGiven = ({ why, left = 0 }: { why?: "none" | "full"; left?: number }) => {
	if (why === "none") {
		notify("No colors in that text", "Try #ff5a36, or rgb(255 90 54).", "error");
	} else if (why === "full") {
		notify("Every color is kept", "Let go of one to add another.");
	} else if (left > 0) {
		notify(
			`${MOST_COLORS} colors are the most`,
			`${left} of them ${left === 1 ? "is" : "are"} left out.`,
		);
	}
};

/** Colors pasted on the page, in any writing, become the gradient's. */
export const usePastedColors = (
	gradient: TGradient,
	onChange: (gradient: TGradient) => void,
	isOff: boolean,
) => {
	const take = (text: string): ReturnType<typeof inGivenColors> => {
		const given = withPastedColors(gradient, text);

		if (given.gradient && given.gradient !== gradient) {
			onChange(given.gradient);
		}

		return given;
	};
	const latest = useRef(take);
	useEffect(() => {
		latest.current = take;
	});
	useEffect(() => {
		if (isOff) {
			return;
		}

		const onPaste = (event: ClipboardEvent) => {
			const text = event.clipboardData?.getData("text/plain") ?? "";

			if (!text || event.clipboardData?.files.length || isTyping(event.target)) {
				return;
			}

			const given = latest.current(text);

			// Any other text was meant for somewhere else.
			if (given.gradient || given.why !== "none") {
				event.preventDefault();
				notifyGiven(given);
			}
		};
		window.addEventListener("paste", onPaste);

		return () => window.removeEventListener("paste", onPaste);
	}, [isOff]);
};

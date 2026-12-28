/** Whether a finger, or the mouse's button, is down anywhere on the page. */
let pressed = 0;

const press = () => {
	pressed += 1;
};
const lift = () => {
	pressed = Math.max(pressed - 1, 0);
};

if (typeof window !== "undefined") {
	window.addEventListener("pointerdown", press, { capture: true });
	window.addEventListener("pointerup", lift, { capture: true });
	window.addEventListener("pointercancel", lift, { capture: true });
}

/** How long a hand is waited for before it's asked again, in ms. */
const AGAIN = 250;

/**
 * Runs something after so long, in ms, but never while someone's dragging: the hand comes first.
 * What it gives back calls it off.
 */
export const atRest = (run: () => void, after: number) => {
	let wait = 0;
	const tryNow = () => {
		if (pressed > 0) {
			wait = window.setTimeout(tryNow, AGAIN);
		} else {
			run();
		}
	};
	wait = window.setTimeout(tryNow, after);

	return () => window.clearTimeout(wait);
};

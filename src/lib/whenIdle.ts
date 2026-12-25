/** Does something once the browser has a moment, and in two seconds at the latest. */
export const whenIdle = (act: () => void) => {
	if ("requestIdleCallback" in window) {
		window.requestIdleCallback(act, { timeout: 2000 });
	} else {
		setTimeout(act, 300);
	}
};

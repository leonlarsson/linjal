/** The server sends Explore on its first wall. */
export const EXPLORE_ARRIVAL_ID = "explore-arrival";

export const EXPLORE_ARRIVAL_SCRIPT = `(() => {
	try {
		if (location.hash.length > 1 || (history.state && history.state.exploreAt)) {
			const style = document.createElement("style");
			style.id = "${EXPLORE_ARRIVAL_ID}";
			style.textContent = "[data-explore-stage] > * { visibility: hidden !important; }";
			document.head.append(style);
		}
	} catch {}
})();`;

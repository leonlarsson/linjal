/**
 * The server sends Explore on its first wall. Come by a link to a pattern, or back to a wall
 * further in, that isn't what's to be seen first: a script in the head hides it until the page has
 * the right one (`ui/explore/ExplorePage.tsx`, which takes this away again).
 */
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

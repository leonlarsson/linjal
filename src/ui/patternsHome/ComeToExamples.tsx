import { useElementScrollRestoration, useRouter } from "@tanstack/react-router";
import { useLayoutEffect } from "react";

const come = () => document.getElementById("examples")?.closest("section")?.scrollIntoView();

/** The same as the page is loaded, unless this place in the tab's history was scrolled before. */
const SCRIPT = `history.state?.__TSR_key || document.getElementById("examples").closest("section").scrollIntoView();`;

/** Brings a page that's opened for its examples to them: as it's sent, before its first paint. */
export const ComeToExamples = ({ isSent }: { isSent: boolean }) => {
	const router = useRouter();
	const before = useElementScrollRestoration({
		getElement: () => (typeof window === "undefined" ? null : window),
	});
	useLayoutEffect(() => {
		if (isSent || before) {
			return;
		}

		// Come to from another page: once the router has taken it to its top.
		const forget = router.subscribe("onRendered", come);
		const frame = requestAnimationFrame(forget);

		return () => {
			cancelAnimationFrame(frame);
			forget();
		};
	}, []);

	return isSent && <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
};

import type { ErrorComponentProps } from "@tanstack/react-router";

import { hereOf } from "#/editor/explore/explore";
import { startOver, trailWhereLeft } from "#/editor/explore/exploreInHand";
import { linkIfAny } from "#/editor/keeping/startAnew";
import { patternToLink } from "#/editor/patterns/patternLink";

import { PageButton } from "../kit";
import { StartAnewScreen } from "../shell/StartAnewScreen";

import { FIRST_TRAIL } from "./readyMade";

/** The link of the wall that was open; none for the first, which is where the page starts. */
const addressInHand = () => {
	const trail = trailWhereLeft(FIRST_TRAIL.steps[0]);
	const link = trail && trail.at > 0 ? linkIfAny(hereOf(trail).picture, patternToLink) : null;

	return link && `/patterns/explore#${link}`;
};

/** Explore when it broke. */
export const ExploreErrorScreen = (props: ErrorComponentProps) => (
	<StartAnewScreen
		{...props}
		title="Explore stopped working"
		startLabel="Start over"
		onStartAnew={startOver}
		elsewhere={<PageButton to="/patterns">Go to patterns</PageButton>}
		addressInHand={addressInHand}
		copiedNote="It holds the pattern that was in the middle."
	>
		Something went wrong with the patterns that were open. Start over to go on from the first ones.
	</StartAnewScreen>
);

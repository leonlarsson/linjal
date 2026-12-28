import type { ErrorComponentProps } from "@tanstack/react-router";

import { linkInHand, startWithNewPattern } from "#/editor/keeping/startAnew";

import { PageButton } from "../kit";
import { StartAnewScreen } from "../shell/StartAnewScreen";

const addressInHand = () => {
	const link = linkInHand();

	return link && `/patterns#${link}`;
};

/** The patterns page when it broke. */
export const PatternErrorScreen = (props: ErrorComponentProps) => (
	<StartAnewScreen
		{...props}
		title="The pattern generator stopped working"
		startLabel="Start with a new pattern"
		onStartAnew={startWithNewPattern}
		elsewhere={<PageButton to="/editor">Go to the editor</PageButton>}
		addressInHand={addressInHand}
		copiedNote="It holds the pattern that was open."
	>
		Something went wrong with the pattern that was open. Start with a new one to go on: Undo still
		has the ones before it. To keep this one, copy its link first.
	</StartAnewScreen>
);

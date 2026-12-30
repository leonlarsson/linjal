import type { ErrorComponentProps } from "@tanstack/react-router";

import { gradientLinkInHand, startGradientAnew } from "#/editor/gradients/gradientInHand";
import { READY_GRADIENTS, readyIn } from "#/editor/gradients/readyGradients";
import { sizeOfWindow } from "#/editor/gradients/windowSize";

import { PageButton } from "../kit";
import { StartAnewScreen } from "../shell/StartAnewScreen";

const addressInHand = () => {
	const link = gradientLinkInHand();

	return link && `/gradients/editor#${link}`;
};

const startAnew = () => {
	const size = sizeOfWindow(window.innerWidth, window.innerHeight);
	const [first, second] = READY_GRADIENTS;
	startGradientAnew([readyIn(first, size), readyIn(second, size)]);
};

/** The gradient editor when it broke. */
export const GradientErrorScreen = (props: ErrorComponentProps) => (
	<StartAnewScreen
		{...props}
		title="The gradient editor stopped working"
		startLabel="Start with a new gradient"
		onStartAnew={startAnew}
		elsewhere={<PageButton to="/gradients">Go to gradients</PageButton>}
		addressInHand={addressInHand}
		copiedNote="It holds the gradient that was open."
	>
		Something went wrong with the gradient that was open. Start with a new one to go on: Undo still
		has the ones before it. To keep this one, copy its link first.
	</StartAnewScreen>
);

import type { ErrorComponentProps } from "@tanstack/react-router";

import { printLinkInHand, startWithNewPrint } from "#/editor/overprint/overprintInHand";

import { PageButton } from "../kit";
import { StartAnewScreen } from "../shell/StartAnewScreen";

const addressInHand = () => {
	const link = printLinkInHand();

	return link && `/patterns/overprint#${link}`;
};

/** Overprint when it broke. */
export const OverprintErrorScreen = (props: ErrorComponentProps) => (
	<StartAnewScreen
		{...props}
		title="Overprint stopped working"
		startLabel="Start with a new print"
		onStartAnew={startWithNewPrint}
		elsewhere={<PageButton to="/patterns">Go to patterns</PageButton>}
		addressInHand={addressInHand}
		copiedNote="It holds the print that was open."
	>
		Something went wrong with the print that was open. Start with a new one to go on: Undo still has
		the ones before it. To keep this one, copy its link first.
	</StartAnewScreen>
);

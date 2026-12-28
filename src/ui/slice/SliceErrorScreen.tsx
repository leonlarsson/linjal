import type { ErrorComponentProps } from "@tanstack/react-router";

import { sliceLinkInHand, startSliceAnew } from "#/editor/slice/sliceInHand";
import { sizeFor } from "#/editor/slice/sliceSizes";
import { composedSlice } from "#/editor/slice/slicesComposed";

import { PageButton } from "../kit";
import { StartAnewScreen } from "../shell/StartAnewScreen";

const addressInHand = () => {
	const link = sliceLinkInHand();

	return link && `/patterns/slice#${link}`;
};

const startAnew = () => {
	const size = sizeFor(window.innerWidth, window.innerHeight);
	startSliceAnew([composedSlice(0, size), composedSlice(1, size)]);
};

/** Slice when it broke. */
export const SliceErrorScreen = (props: ErrorComponentProps) => (
	<StartAnewScreen
		{...props}
		title="Slice stopped working"
		startLabel="Start with a new picture"
		onStartAnew={startAnew}
		elsewhere={<PageButton to="/patterns">Go to patterns</PageButton>}
		addressInHand={addressInHand}
		copiedNote="It holds the picture that was open."
	>
		Something went wrong with the picture that was open. Start with a new one to go on: Undo still
		has the ones before it. To keep this one, copy its link first.
	</StartAnewScreen>
);

import { type RefObject, useEffect, useRef } from "react";

import type { TSlice } from "#/doc/slice/sliceSchema";
import type { TVec } from "#/lib/math";
import { zoomOfWheel } from "#/ui/shell/wheel";

import { withSized, withSlid } from "./laidPieces";
import type { TInHand } from "./useInHand";

/** How long the wheel rests before what it sized is a step to undo, in ms. */
const WHEEL_RESTS = 350;

interface IWheelSizing {
	slice: TSlice;
	/** Heard of by the view before it zooms: true when a piece's pattern has taken the wheel. */
	wheel: RefObject<(event: WheelEvent) => boolean>;
	held: TInHand;
	zoom: number;
	inStage: (event: WheelEvent) => TVec;
	onPicture: (at: TVec) => TVec;
	isOnPicked: (at: TVec) => boolean;
	ask: () => void;
	onChange: (slice: TSlice) => void;
}

/** The wheel and the keys size and slide the picked piece's pattern, a step to undo once they rest. */
export const useWheelSizing = ({
	slice,
	wheel,
	held: { gesture, take, pickedPiece },
	zoom,
	inStage,
	onPicture,
	isOnPicked,
	ask,
	onChange,
}: IWheelSizing) => {
	const wheeled = useRef<{ slice: TSlice; rests: number } | null>(null);
	const settle = () => {
		if (wheeled.current) {
			window.clearTimeout(wheeled.current.rests);
			const { slice: sized } = wheeled.current;
			wheeled.current = null;
			onChange(sized);
		}
	};
	const settleNow = useRef(settle);
	settleNow.current = settle;
	const hold = (next: TSlice) => {
		window.clearTimeout(wheeled.current?.rests);
		wheeled.current = {
			slice: next,
			rests: window.setTimeout(() => settleNow.current(), WHEEL_RESTS),
		};
		take({ slice: next });
		ask();
	};
	useEffect(() => () => window.clearTimeout(wheeled.current?.rests), []);
	wheel.current = (event) => {
		if (gesture.current) {
			// A wheel that's still rolling out as a drag begins would size the picture under it.
			return true;
		}

		const at = inStage(event);
		const now = pickedPiece();

		if (!now?.piece.pattern || !isOnPicked(at)) {
			return false;
		}

		const { factor, by } = zoomOfWheel(event);
		hold(
			factor === null
				? withSlid(slice, now, [-by[0] / zoom, -by[1] / zoom])
				: withSized(slice, now, factor, onPicture(at)),
		);

		return true;
	};

	return { wheeled, settle, hold };
};

import { useState } from "react";

import {
	adjustColor,
	type IColorAdjustment,
	moveStops,
	recolorStops,
	stopOrder,
} from "#/doc/look/gradientStops";
import type { TGradientStop } from "#/doc/schema/paint";
import { notify } from "#/editor/asking/toasts";
import { useEditor } from "#/editor/store/store";
import { clamp } from "#/lib/math";

const NO_ADJUSTMENT: IColorAdjustment = { hueShift: 0, lightness: 0, opacityScale: 1 };

/** The stops that are picked, the main one of them, and what's done to them together. */
export const usePickedStops = (
	stops: TGradientStop[],
	onChange: (stops: TGradientStop[]) => void,
) => {
	const pickedStop = useEditor((s) => s.pickedStop);
	const setPickedStop = useEditor((s) => s.setPickedStop);
	const primary = Math.min(pickedStop, stops.length - 1);
	const [picked, setPicked] = useState<number[]>(() => [primary]);
	const pickedSet = new Set(picked.includes(primary) ? picked : [primary]);
	const pickedList = [...pickedSet];
	const order = stopOrder(stops);
	const rank = order.indexOf(primary);

	// A colour adjustment is worked from the stops as they were when it began.
	// So dragging a slider back undoes it exactly.
	// Any other edit begins afresh.
	const [adjustment, setAdjustment] = useState<{
		base: TGradientStop[] | null;
		values: IColorAdjustment;
	}>({ base: null, values: NO_ADJUSTMENT });

	// A recolouring of several stops is worked from them as they were when it began too.
	// So one drag in the colour picker keeps every stop's own shade however far it goes.
	const [recolorBase, setRecolorBase] = useState<TGradientStop[] | null>(null);

	const change = (next: TGradientStop[]) => {
		setAdjustment({ base: null, values: NO_ADJUSTMENT });
		setRecolorBase(null);
		onChange(next);
	};
	const pick = (indices: number[], main: number) => {
		setPicked(indices.includes(main) ? indices : [...indices, main]);
		setPickedStop(main);
		setAdjustment({ base: null, values: NO_ADJUSTMENT });
		setRecolorBase(null);
	};

	const nudge = (amount: number) => change(moveStops(stops, pickedList, amount));
	const step = (by: number, isExtending: boolean) => {
		const next = order[clamp(rank + by, 0, order.length - 1)];
		pick(isExtending ? [...pickedList, next] : [next], next);
	};
	const removePicked = () => {
		if (stops.length - pickedSet.size < 2) {
			notify("A gradient keeps at least two stops");

			return;
		}

		// The stop before the first one removed is picked next (or, from the start, the first left).
		const firstRank = Math.min(...pickedList.map((i) => order.indexOf(i)));
		const neighbour =
			order
				.slice(0, firstRank)
				.reverse()
				.find((i) => !pickedSet.has(i)) ??
			order.find((i) => !pickedSet.has(i)) ??
			0;
		const kept = stops.filter((_, i) => !pickedSet.has(i));
		const newIndex = kept.indexOf(stops[neighbour]);
		change(kept);
		pick([newIndex], newIndex);
	};
	const primaryStop = stops[primary];
	const adjust = (values: Partial<IColorAdjustment>) => {
		const base = adjustment.base ?? stops;
		const next = { ...adjustment.values, ...values };
		setAdjustment({ base, values: next });
		setRecolorBase(null);
		onChange(
			base.map((stop, i) =>
				pickedSet.has(i) ? { ...stop, color: adjustColor(stop.color, next) } : stop,
			),
		);
	};

	const recolor = (color: string) => {
		const base = recolorBase ?? stops;
		setRecolorBase(base);
		setAdjustment({ base: null, values: NO_ADJUSTMENT });
		onChange(recolorStops(base, pickedList, primary, color));
	};
	const matchColor = () =>
		change(
			stops.map((stop, i) => (pickedSet.has(i) ? { ...stop, color: primaryStop.color } : stop)),
		);

	return {
		stops,
		primary,
		pickedSet,
		pickedList,
		order,
		rank,
		adjustment: adjustment.values,
		change,
		pick,
		nudge,
		step,
		removePicked,
		adjust,
		recolor,
		matchColor,
	};
};

export type TPickedStops = ReturnType<typeof usePickedStops>;

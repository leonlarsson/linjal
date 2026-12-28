import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

export const SETTLE: IReadyMotion = {
	id: "settle",
	name: "Settle",
	family: "in",
	hint: "Each part fades in as it drifts up the last little way. Quiet, and goes with anything.",
	length: 1.6,
	turnShare: 0.6,
	order: null,
	cutsWords: true,
	make: (stage) => {
		const far = stage.size * 0.07 * stage.amount;

		for (const part of stage.parts) {
			const { at, span } = stage.comesIn(part);
			stage.pose(part, [
				{ at, y: far, ease: EASE.settle },
				{ at: at + span, y: 0 },
			]);
			stage.pose(part, [
				{ at, opacity: 0, ease: "easeOut" },
				{ at: at + span * 0.55, opacity: 1 },
			]);

			if (stage.goesOut) {
				const out = stage.goesOutAt(part);
				stage.pose(part, [
					{ at: out.at, y: 0, ease: [0.5, 0, 0.75, 0] },
					{ at: out.at + out.span, y: -far * 0.8 },
				]);
				stage.pose(part, [
					{ at: out.at + out.span * 0.25, opacity: 1, ease: "easeIn" },
					{ at: out.at + out.span, opacity: 0 },
				]);
			}
		}
	},
};

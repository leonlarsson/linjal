import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

import { leaning, nimbleness } from "./parts";

export const POP: IReadyMotion = {
	id: "pop",
	name: "Pop",
	family: "in",
	hint: "Each part springs up from nothing, a little too far, and settles.",
	length: 1.3,
	turnShare: 0.42,
	order: null,
	cutsWords: true,
	make: (stage) => {
		for (const part of stage.parts) {
			const lively = nimbleness(part) * stage.amount;
			const { at, span } = stage.comesIn(part);
			const lean = (stage.chance(part, "lean") < 0.5 ? -1 : 1) * 14 * leaning(part) * stage.amount;
			stage.pose(part, [
				{ at, scale: 0, rotation: lean, ease: [0.2, 0.6, 0.35, 1] },
				{
					at: at + span * 0.44,
					scale: 1 + 0.15 * lively,
					rotation: -lean * 0.22,
					ease: EASE.swing,
				},
				{
					at: at + span * 0.7,
					scale: 1 - 0.045 * lively,
					rotation: lean * 0.07,
					ease: EASE.swing,
				},
				{ at: at + span, scale: 1, rotation: 0 },
			]);

			if (stage.goesOut) {
				const out = stage.goesOutAt(part);
				stage.pose(part, [
					{ at: out.at, scale: 1, rotation: 0, ease: EASE.swing },
					{
						at: out.at + out.span * 0.38,
						scale: 1 + 0.1 * lively,
						rotation: -lean * 0.2,
						ease: EASE.leave,
					},
					{ at: out.at + out.span, scale: 0, rotation: lean },
				]);
			}
		}
	},
};

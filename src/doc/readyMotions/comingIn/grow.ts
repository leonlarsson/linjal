import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

import { foot, nimbleness } from "./parts";

export const GROW: IReadyMotion = {
	id: "grow",
	name: "Grow",
	family: "in",
	hint: "Shoots up from the ground it stands on and sways to rest.",
	length: 1.5,
	turnShare: 0.5,
	order: null,
	cutsWords: true,
	make: (stage) => {
		for (const part of stage.parts) {
			const lively = nimbleness(part) * stage.amount;
			const { at, span } = stage.comesIn(part);
			const standing = foot(part);
			stage.pose(
				part,
				[
					{ at, scaleX: 0.5, scaleY: 0, ease: [0.25, 0.4, 0.3, 1] },
					{
						at: at + span * 0.4,
						scaleX: 1 - 0.13 * lively,
						scaleY: 1 + 0.2 * lively,
						ease: EASE.swing,
					},
					{
						at: at + span * 0.62,
						scaleX: 1 + 0.07 * lively,
						scaleY: 1 - 0.08 * lively,
						ease: EASE.swing,
					},
					{
						at: at + span * 0.81,
						scaleX: 1 - 0.02 * lively,
						scaleY: 1 + 0.028 * lively,
						ease: EASE.swing,
					},
					{ at: at + span, scaleX: 1, scaleY: 1 },
				],
				standing,
			);

			if (stage.goesOut) {
				const out = stage.goesOutAt(part);
				stage.pose(
					part,
					[
						{ at: out.at, scaleX: 1, scaleY: 1, ease: EASE.swing },
						{
							at: out.at + out.span * 0.36,
							scaleX: 1 - 0.05 * lively,
							scaleY: 1 + 0.1 * lively,
							ease: EASE.leave,
						},
						{ at: out.at + out.span, scaleX: 0.6, scaleY: 0 },
					],
					standing,
				);
			}
		}
	},
};

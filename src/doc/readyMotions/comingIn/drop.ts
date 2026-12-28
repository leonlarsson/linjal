import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

import { foot, nimbleness } from "./parts";

export const DROP: IReadyMotion = {
	id: "drop",
	name: "Drop",
	family: "in",
	hint: "Falls in from above, lands with its weight and bounces once.",
	length: 1.5,
	turnShare: 0.52,
	order: null,
	cutsWords: true,
	make: (stage) => {
		for (const part of stage.parts) {
			const lively = nimbleness(part) * stage.amount;
			const above = -(part.box.maxY + 4);
			const { at, span } = stage.comesIn(part);
			const hop = Math.min(part.height * 0.22, stage.size * 0.09) * lively;
			const squash = 0.2 * lively;
			const standing = foot(part);
			stage.pose(
				part,
				[
					{ at, y: above, scaleX: 1 - 0.06 * lively, scaleY: 1 + 0.12 * lively, ease: EASE.fall },
					{
						at: at + span * 0.44,
						y: 0,
						scaleX: 1 - 0.06 * lively,
						scaleY: 1 + 0.12 * lively,
						ease: EASE.climb,
					},
					{
						at: at + span * 0.53,
						y: 0,
						scaleX: 1 + squash * 0.8,
						scaleY: 1 - squash,
						ease: EASE.swing,
					},
					{
						at: at + span * 0.7,
						y: -hop,
						scaleX: 1 - squash * 0.14,
						scaleY: 1 + squash * 0.2,
						ease: EASE.swing,
					},
					{
						at: at + span * 0.86,
						y: 0,
						scaleX: 1 + squash * 0.22,
						scaleY: 1 - squash * 0.28,
						ease: EASE.swing,
					},
					{ at: at + span, y: 0, scaleX: 1, scaleY: 1 },
				],
				standing,
			);

			if (stage.goesOut) {
				const out = stage.goesOutAt(part);
				stage.pose(
					part,
					[
						{ at: out.at, y: 0, scaleX: 1, scaleY: 1, ease: EASE.swing },
						{
							at: out.at + out.span * 0.24,
							y: 0,
							scaleX: 1 + squash * 0.5,
							scaleY: 1 - squash * 0.6,
							ease: EASE.climb,
						},
						{
							at: out.at + out.span * 0.52,
							y: -hop * 1.5,
							scaleX: 1 - squash * 0.2,
							scaleY: 1 + squash * 0.3,
							ease: EASE.fall,
						},
						{
							at: out.at + out.span,
							y: stage.doc.height - part.box.minY + part.height * squash * 0.6 + 4,
							scaleX: 1 - squash * 0.3,
							scaleY: 1 + squash * 0.6,
						},
					],
					standing,
				);
			}
		}
	},
};

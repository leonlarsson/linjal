import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

export const UNFOLD: IReadyMotion = {
	id: "unfold",
	name: "Unfold",
	family: "in",
	hint: "Opens out from the middle, everything finding its place at once.",
	length: 1.5,
	turnShare: 0.72,
	order: "fromMiddle",
	cutsWords: true,
	whyOff: (stage) => (stage.parts.length < 2 ? "Needs more than one part to open out." : null),
	make: (stage) => {
		for (const part of stage.parts) {
			const x = stage.middle[0] - part.middle[0];
			const y = stage.middle[1] - part.middle[1];
			const curl = stage.inRow ? 0 : -55 * stage.amount;
			const isMiddle = Math.hypot(x, y) < stage.size * 0.04;
			const { at, span } = stage.comesIn(part);
			stage.pose(
				part,
				[
					{
						at,
						scale: 0,
						rotation: isMiddle ? 0 : curl,
						ease: [0.18, 0.9, 0.25, 1.02 + 0.03 * stage.amount],
					},
					{ at: at + span, scale: 1, rotation: 0 },
				],
				stage.middle,
			);

			if (stage.goesOut) {
				const out = stage.goesOutAt(part);
				stage.pose(
					part,
					[
						{ at: out.at, scale: 1, rotation: 0, ease: EASE.swing },
						{
							at: out.at + out.span * 0.3,
							scale: 1.035,
							rotation: isMiddle ? 0 : -curl * 0.04,
							ease: EASE.leave,
						},
						{ at: out.at + out.span, scale: 0, rotation: isMiddle ? 0 : curl },
					],
					stage.middle,
				);
			}
		}
	},
};

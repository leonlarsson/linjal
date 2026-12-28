import { percent } from "../settings/items";
import type { IOwnGroup } from "../settings/kinds";
import { whyNoSwell } from "../shared/truchet";

export const TRUCHET_GROUPS: IOwnGroup[] = [
	{
		id: "truchet",
		title: "Swell",
		keywords: "thick thin width weight ink calligraphy",
		settings: [
			percent(
				"truchet.swell",
				"Swell",
				"How far the lines swell and thin out from place to place: at 0% they're one width all along.",
				{ whyOff: whyNoSwell },
			),
			percent("truchet.swellScale", "Swell size", "How large the places are where they swell.", {
				min: 30,
				max: 300,
				ownerPath: "truchet.swell",
				label: "Size",
				whyOff: (settings) =>
					whyNoSwell(settings) ?? (settings.truchet.swell === 0 ? "Turn up Swell first." : null),
			}),
		],
	},
];

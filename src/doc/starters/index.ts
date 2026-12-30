import { newDoc } from "../makers";
import type { TDoc } from "../schema";

import { createKaleidoscopeDoc } from "./kaleidoscope";
import { createLightShowDoc } from "./lightShow";
import { createLitGemDoc } from "./litGem";
import { createMonaLisaDoc } from "./monaLisa/monaLisa";
import { createPrismDoc } from "./prism";
import { createSolarDoc } from "./solar/solar";
import { createSpectrumDoc } from "./spectrum";
import { createSpotlightsDoc } from "./spotlights";
import { createStreetDoc } from "./street/street";

export interface IStarter {
	id: string;
	name: string;
	description: string;
	create: () => TDoc;
	/** An artboard with nothing on it, so there's no picture of it. */
	isEmpty?: boolean;
}

/** Documents to start from. The first is what a new browser opens with. */
export const STARTERS: IStarter[] = [
	{
		id: "prism",
		name: "Prism",
		description: "Facets, glow and halftone on a looping gem.",
		create: createPrismDoc,
	},
	{
		id: "kaleidoscope",
		name: "Kaleidoscope",
		description:
			"A mandala from a few drawn parts, mirrored all the way round, in rings that turn.",
		create: createKaleidoscopeDoc,
	},
	{
		id: "neon-street",
		name: "Neon Street",
		description: "A rainy street at night with animated neon.",
		create: createStreetDoc,
	},
	{
		id: "mona-lisa",
		name: "Mona Lisa",
		description:
			"The portrait as a low-poly mesh of light: facets, glowing wires, a scan that lights them.",
		create: createMonaLisaDoc,
	},
	{
		id: "lit-gem",
		name: "Lit Gem",
		description:
			"One gem in one color, lit by a lamp that goes round it: drag the lamp and the facets follow.",
		create: createLitGemDoc,
	},
	{
		id: "light-show",
		name: "Light Show",
		description:
			"Three colored lamps on orbits of their own, each a light of the crystal they cross.",
		create: createLightShowDoc,
	},
	{
		id: "spectrum",
		name: "Spectrum",
		description:
			"White light through a block of glass, fanned into its colors, with sparks that light the facets.",
		create: createSpectrumDoc,
	},
	{
		id: "spotlights",
		name: "Spotlights",
		description:
			"A night on stage: spotlights sweep a faceted wall over a booth, speakers and a crowd.",
		create: createSpotlightsDoc,
	},

	{
		id: "solar-system",
		name: "Solar System",
		description: "The sun and eight planets, each a group carried around its orbit by keyframes.",
		create: createSolarDoc,
	},
	{
		id: "blank",
		name: "Blank",
		description: "An empty 512 × 512 artboard.",
		isEmpty: true,
		create: () => newDoc({ name: "Untitled" }),
	},
	{
		id: "sprite",
		name: "Sprite",
		description: "A small 64 × 64 artboard with a see-through background, for sprite art.",
		isEmpty: true,
		create: () =>
			newDoc({
				name: "Sprite",
				width: 64,
				height: 64,
				background: {
					color: "#07080b",
					isTransparent: true,
					pattern: "none",
					patternColor: "#2ff0b422",
					patternSize: 8,
					patternLineWidth: 1,
				},
				animation: { duration: 1, framesPerSecond: 12, tracks: [] },
			}),
	},
];

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { lightnessOf } from "#/lib/color";
import { hundredths } from "#/lib/math";

import { type TThrows, throwsOf } from "../shared/throws";

import {
	COLORED_BY,
	type TWireframe,
	type TWireframeStyle,
	WireframeSchema,
} from "./wireframeSchema";

type TLook = Partial<TWireframe>;

/** What a style asks for besides its things. */
export const STYLE_LOOKS: Record<TWireframeStyle, TLook> = {
	solid: {},
	nested: { behind: 1, fade: 0.65 },
	swarm: {},
	planet: { starCount: 90 },
	ring: {},
	knot: {},
	vase: {},
	shell: {},
	land: { perspective: 0.6, fade: 0.75 },
	ripples: {},
	well: {},
	tunnel: { perspective: 0.75, fade: 0.7, thinning: 0.7 },
	city: { perspective: 0.35 },
	hypercube: { pointSize: 5, lineWidth: 1.4 },
	gyroscope: { fade: 0.6 },
	spiral: {},
	rows: { perspective: 0 },
};

const STYLED = [
	...new Set(Object.values(STYLE_LOOKS).flatMap(Object.keys)),
] as (keyof TWireframe)[];

/** One with a style's own look in place of the last one's. */
export const withWireframeStyle = <T extends Pick<TPatternSettings, "variant" | "wireframe">>(
	settings: T,
	variant: string,
): T => {
	const usual = WireframeSchema.parse({});
	const [last, next] = [settings.variant, variant].map(
		(one) => STYLE_LOOKS[one as TWireframeStyle] ?? {},
	);
	const back = Object.fromEntries(
		STYLED.filter((key) => key in last).map((key) => [key, usual[key]]),
	);

	return { ...settings, variant, wireframe: { ...settings.wireframe, ...back, ...next } };
};

/** Things that change how all of it looks, one or two of them to a throw. */
const TWISTS: ((throws: TThrows) => TLook)[] = [
	// Seen through.
	({ between }) => ({ behind: between(0.2, 0.7) }),
	({ between }) => ({ behind: 1, fade: between(0.5, 0.9) }),
	// Points where the lines meet.
	({ between }) => ({ pointSize: between(3, 7), lineWidth: between(0.5, 0.9) }),
	// Lit, as an engraver would have it.
	({ between }) => ({
		shade: between(0.7, 1),
		lineWidth: between(1.8, 3.2),
		lightAngle: between(-160, -20),
	}),
	// A heavy outline round light lines.
	({ between }) => ({ outlineWidth: between(3, 6), lineWidth: between(0.6, 1) }),
	// Coming apart.
	({ between }) => ({ burst: between(0.2, 0.8) }),
	// Gone soft.
	({ between }) => ({ melt: between(0.3, 0.8) }),
	({ between }) => ({ roundness: between(0.4, 1) }),
	// Turning, and leaving itself behind.
	({ between, whole, pick }) => ({
		echoCount: whole(3, 8),
		echoStrength: between(0.3, 0.7),
		echoTurn: pick([-1, 1]) * between(3, 14),
	}),
	({ between, whole }) => ({
		echoCount: whole(3, 9),
		echoStrength: between(0.3, 0.7),
		echoTurn: 0,
		echoShift: between(0.12, 0.4),
		echoAngle: between(-180, 180),
	}),
	({ between }) => ({ loss: between(0.1, 0.28) }),
	({ pick }) => ({ coloredBy: pick(COLORED_BY.slice(1)) }),
	({ pick }) => ({ coloredBy: pick(COLORED_BY.slice(1)) }),
	({ between }) => ({ lineWidth: between(2, 3.4) }),
	({ whole }) => ({ starCount: whole(60, 260) }),
];

/** What a poor print or an old screen leaves of it. */
const PRINTS: ((throws: TThrows) => TLook)[] = [
	({ between }) => ({ misprint: between(0.2, 0.7), coloredBy: "depth" }),
	({ between }) => ({ wear: between(0.4, 0.9) }),
	({ between }) => ({ shake: between(0.25, 0.8), wear: between(0.2, 0.6) }),
	({ between }) => ({ washed: between(0.4, 1), wear: between(0.2, 0.6) }),
];

/** What gains nothing from being bent, burst or left behind, since it fills the picture as it is. */
const FILLS: ReadonlySet<string> = new Set(["land", "tunnel", "city"]);

const SOLID: ReadonlySet<string> = new Set(["solid", "nested", "swarm", "rows", "hypercube"]);

const apartInLight = ([ground, first = ground]: string[]) =>
	Math.abs(lightnessOf(ground) - lightnessOf(first));

/** A throw with its style's look, a twist or two, and colors made for it. */
export const wireframeLook = <T extends TPatternSettings>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const throws = throwsOf(Math.floor(random() * 1e9));
	const { pick, chance, between } = throws;
	const { colors } = pick(sets);
	const style = STYLE_LOOKS[thrown.variant as TWireframeStyle] ?? {};
	const look: TLook = {
		...style,
		perspective: style.perspective ?? pick([0, between(0.2, 0.5), between(0.4, 0.8)]),
		lineWidth: style.lineWidth ?? between(0.9, 2),
		...(chance(0.8) ? pick(TWISTS)(throws) : {}),
		...(chance(0.4) ? pick(TWISTS)(throws) : {}),
		...(chance(0.45) ? pick(PRINTS)(throws) : {}),
	};

	if (FILLS.has(thrown.variant)) {
		look.echoCount = 0;
		look.burst = 0;
		look.roundness = 0;
		look.behind = Math.min(look.behind ?? 0, 0.3);
		look.melt = 0;
		// With no outline to go by, more gone than this only looks broken.
		look.loss = Math.min(look.loss ?? 0, 0.16);
		look.fade = Math.min(look.fade ?? 0.5, thrown.variant === "tunnel" ? 0.6 : 0.75);
	}

	// A few long lines on the dark are lost when they're thin.
	if (thrown.variant === "tunnel") {
		look.lineWidth = Math.max(look.lineWidth ?? 1, 2);
		look.thinning = 0.45;
	}

	// A sheet pushed onto a ball is only a crumpled sheet.
	if (!SOLID.has(thrown.variant)) {
		look.roundness = 0;
	}

	return {
		...thrown,
		// Thin lines need colors that stand out from what they lie on.
		colors: chance(0.88) || apartInLight(thrown.colors) < 0.3 ? colors : thrown.colors,
		wireframe: {
			...thrown.wireframe,
			...Object.fromEntries(
				Object.entries(look).map(([key, value]) => [
					key,
					typeof value === "number" ? hundredths(value) : value,
				]),
			),
		},
	};
};

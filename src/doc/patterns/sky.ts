import { clamp, seededRandom } from "#/lib/math";

import { type TOrb } from "./ridgelines/ridgelineSettings";
import { skylineOf } from "./ridgelines/ridgelines";
import { keptShare } from "./settings/items";
import type { TPatternOptions } from "./shared/parts";

/**
 * Where a land's suns and moons go when what's under them changes. Someone placed them for one
 * land, and a throw makes another, whose mountains may stand where they were: what they are is
 * kept, and where they are is worked out again from the new land. Only throws ask for this, and
 * write what they get into the settings; a place someone types or drags is that place.
 */

type TSettings = Omit<TPatternOptions, "box">;

interface IPictureSize {
	width: number;
	height: number;
}

/** What a land is looked at in when nobody says how large the picture is. */
const USUAL_PICTURE: IPictureSize = { width: 1920, height: 1080 };

/** Whether it's a land with a sky someone had a hand in. */
const hasPlacedSky = ({ kind, ridgelines }: TSettings) =>
	kind === "ridgelines" && ridgelines.orbs.some((orb) => orb.isPlaced);

/** Places all over a round thing, from its middle at 0 to its edge at 1, as evenly as seeds in a head. */
const SPOTS = Array.from({ length: 120 }, (_, i) => {
	const [out, angle] = [Math.sqrt((i + 0.5) / 120), i * 2.399963];

	return [Math.cos(angle) * out, Math.sin(angle) * out] as const;
});

/** How wide a land is looked at: a small one has the same peaks and is there several times as soon. */
const LOOKED_AT_WIDTH = 640;

/**
 * A small picture of a land, to ask how much of an orb it leaves to see. With `hasHorizon`, land
 * that ends in the picture has its horizon go on beside it, where nothing should be put lower.
 */
const lookAt = (settings: TSettings, size: IPictureSize, hasHorizon = false) => {
	const scale = Math.min(LOOKED_AT_WIDTH / size.width, 1);
	const [width, height] = [size.width * scale, size.height * scale];
	const { roomAbove, roomBeside } = settings.ridgelines;
	const landAt = skylineOf({
		...settings,
		size: settings.size * scale,
		box: { minX: 0, minY: 0, maxX: width, maxY: height },
	});
	const skyline = (x: number) => (hasHorizon ? Math.min(landAt(x), roomAbove * height) : landAt(x));

	return {
		beside: hasHorizon ? roomBeside : 0,
		width,
		height,
		shorter: Math.min(width, height),
		skyline,
		/** How much of it is in the picture and over the land, from 0 to 1. */
		seenOf: ({ x, y, size }: Pick<TOrb, "x" | "y" | "size">) => {
			const radius = (size * Math.min(width, height)) / 2;
			const seen = SPOTS.filter(([across, down]) => {
				const [px, py] = [x * width + across * radius, y * height + down * radius];

				return px >= 0 && px <= width && py >= 0 && py < skyline(px);
			});

			return seen.length / SPOTS.length;
		},
	};
};

type TPicture = ReturnType<typeof lookAt>;

/** From this size on, an orb can stand half behind the land and be read as going down. */
const LEAST_SETTING = 0.18;
/** How many places are looked at for each. */
const PLACES_LOOKED_AT = 160;
/** How far apart two are at least, and how much room is as good as any more, in shares of the shorter side. */
const LEAST_APART = 0.03;
const ENOUGH_ROOM = 0.12;

/** The best of many places thrown for one, clear of those that have theirs. */
const placeFor = (orb: TOrb, others: TOrb[], picture: TPicture, random: () => number): TOrb => {
	const { width, height, shorter, beside, skyline, seenOf } = picture;
	const radius = (orb.size * shorter) / 2;
	const canSet = orb.size >= LEAST_SETTING;
	const goesDown = random() < 0.5 && canSet;
	// All of it in the picture, unless it's a planet too large for that, and a large one over the
	// land: where that ends in the picture, its end would cut the orb straight down.
	const inset = Math.min(radius / width + Math.max(canSet ? beside : 0, 0.03), 0.45);
	const topmost = Math.min(radius / height + 0.03, 0.4);
	let best = { orb, worth: Number.NEGATIVE_INFINITY };

	for (let i = 0; i < PLACES_LOOKED_AT; i++) {
		// The first of a sky is what the picture is about, so it isn't pushed into a corner.
		const from = others.length === 0 ? Math.max(inset, 0.2) : inset;
		const x = keptShare(from + random() * (1 - from * 2));
		const y = keptShare(topmost + random() * Math.max(1 - topmost, 0) * 0.9);
		const placed = { ...orb, x, y };
		const seen = seenOf(placed);
		const room = Math.min(
			...others.map(
				(other) =>
					Math.hypot((other.x - x) * width, (other.y - y) * height) / shorter -
					(other.size + orb.size) / 2,
			),
			ENOUGH_ROOM,
		);
		// Over the land by enough to look meant, or a good part of it down behind.
		const over = (skyline(x * width) - y * height - radius) / shorter;
		const isSetting = seen < 0.97;
		const suits = isSetting
			? canSet && seen >= 0.5
				? 1 - Math.abs(seen - 0.72) * 2 - (goesDown ? 0 : 0.8)
				: seen * 2 - 3
			: Math.min(over, 0.05) * 8 + 0.5 - (goesDown ? 0.8 : 0);
		const apart = room < LEAST_APART ? (room - LEAST_APART) * 14 - 0.6 : room * 3;
		const worth = suits + apart + random() * 0.35;

		if (worth > best.worth) {
			best = { orb: placed, worth };
		}
	}

	return best.orb;
};

/**
 * Settings with a new land under a sky someone had a hand in: every sun and moon as it was, in a
 * new place that suits this land. The largest gets its place first, the rest theirs round it.
 */
export const withSkyPlacedAnew = <T extends TSettings>(settings: T, size = USUAL_PICTURE): T => {
	if (!hasPlacedSky(settings)) {
		return settings;
	}

	const { ridgelines } = settings;
	const picture = lookAt(settings, size, true);
	const random = seededRandom(settings.seed * 6151 + 29);
	const placed = [...ridgelines.orbs]
		.sort((one, other) => other.size - one.size)
		.reduce<TOrb[]>((there, orb) => [...there, placeFor(orb, there, picture, random)], []);
	const orbs = ridgelines.orbs.map((orb) => placed.find(({ id }) => id === orb.id) ?? orb);

	return { ...settings, ridgelines: { ...ridgelines, orbs } };
};

/** With less of it to see than this, land hides an orb; one that's brought up shows this much. */
const HIDDEN_BELOW = 0.3;
const SHOWN_AGAIN = 0.5;

/**
 * Settings whose land came out a little different from what it was in others (another seed, higher
 * peaks): each sun and moon stays where it is, but for one the land now hides, which comes up as
 * far as it takes to be seen.
 */
export const withSkyKeptInSight = <T extends TSettings>(
	from: TSettings,
	settings: T,
	size = USUAL_PICTURE,
): T => {
	if (from.kind !== settings.kind || !hasPlacedSky(settings)) {
		return settings;
	}

	const { ridgelines } = settings;
	const [before, now] = [lookAt(from, size), lookAt(settings, size)];
	const isRaised = (orb: TOrb) => {
		const seen = now.seenOf(orb);

		// One that showed as little before was put there, half out of the picture or low in a valley.
		return seen < HIDDEN_BELOW && seen < before.seenOf(orb) * 0.9;
	};
	const inSight = (orb: TOrb) => {
		let best = orb;

		for (let y = orb.y; y > 0; y -= 0.005) {
			const higher = { ...orb, y: keptShare(clamp(y, 0, 1)) };

			if (now.seenOf(higher) > now.seenOf(best)) {
				best = higher;
			}

			if (now.seenOf(best) >= SHOWN_AGAIN) {
				break;
			}
		}

		if (now.seenOf(best) >= HIDDEN_BELOW) {
			return best;
		}

		// Mountains to the top of the picture: it's only seen somewhere else.
		const others = ridgelines.orbs.filter((other) => other !== orb);
		const elsewhere = placeFor(orb, others, now, seededRandom(settings.seed * 6151 + 31));

		return now.seenOf(elsewhere) > now.seenOf(best) ? elsewhere : best;
	};
	const orbs = ridgelines.orbs.map((orb) => (isRaised(orb) ? inSight(orb) : orb));

	return orbs.every((orb, i) => orb === ridgelines.orbs[i])
		? settings
		: { ...settings, ridgelines: { ...ridgelines, orbs } };
};

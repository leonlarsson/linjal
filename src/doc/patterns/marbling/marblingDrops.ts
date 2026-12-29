import type { TInkStep } from "#/doc/schema/marbled";
import { clamp, lerp, TAU, type TVec } from "#/lib/math";

import type { TPatternSettings } from "../patternSchema";

import type { TDropLayout } from "./marblingSchema";
import { headingAt, type IBath, styleOfMarbling } from "./marblingStyles";

const MOST_DROPS = 700;

/** How far past the picture's edges drops fall, so ink comes in from outside. */
const PAST = 0.22;

/** Where drops fall, in the order they do. */
const placesIn = (
	layout: TDropLayout,
	count: number,
	{ half, random, angle }: Pick<IBath, "half" | "random" | "angle">,
): TVec[] => {
	const [width, height] = [half[0] * 2, half[1] * 2];
	const past = layout === "rings" ? -0.08 : PAST;
	const [wide, high] = [width + past * 2, height + past * 2];

	if (layout === "ring") {
		// One place, a little off the middle, and others that crowd round it.
		return Array.from({ length: count }, (_, i): TVec => {
			const far = i === 0 ? 0.1 : 0.4 + random() * 0.25;
			const [dx, dy] = headingAt(random() * TAU);

			return [dx * far * width * 0.9, dy * far * height * 0.9];
		});
	}

	if (layout === "grid") {
		const step = Math.sqrt((width * height) / Math.max(count, 1) / 0.88);
		const columns = Math.max(Math.round(width / step), 1);
		const rows = Math.max(Math.round(height / (step * 0.88)), 1);

		return Array.from({ length: rows }, (_, row) =>
			Array.from(
				{ length: columns + (row % 2) },
				(_, i): TVec => [
					-half[0] + ((i + (row % 2 === 0 ? 0.5 : 0)) / columns) * width,
					-half[1] + ((row + 0.5) / rows) * height,
				],
			),
		).flat();
	}

	if (layout === "rows") {
		// Rows across the way it's combed, each row's drops side by side.
		const rows = Math.max(Math.round(Math.sqrt(count) * 0.8), 2);
		const long = Math.hypot(wide, high);
		const [along, across] = [headingAt(angle), headingAt(angle + TAU / 4)];

		return Array.from({ length: count }, (_, i): TVec => {
			const row = i % rows;
			const a = ((Math.floor(i / rows) + random()) / Math.ceil(count / rows) - 0.5) * long;
			const b = ((row + 0.5 + (random() - 0.5) * 0.3) / rows - 0.5) * long;

			return [along[0] * a + across[0] * b, along[1] * a + across[1] * b];
		});
	}

	// Each where there's most room, of a few places tried.
	const places: TVec[] = [];

	for (let i = 0; i < count; i++) {
		let best: TVec = [0, 0];
		let room = -1;

		for (let k = 0; k < (layout === "rings" ? 12 : 4); k++) {
			const at: TVec = [-half[0] - past + random() * wide, -half[1] - past + random() * high];
			const recent = layout === "rings" ? places : places.slice(-24);
			const near = Math.min(...recent.map(([x, y]) => Math.hypot(x - at[0], y - at[1])), 1e6);

			if (near > room) {
				[best, room] = [at, near];
			}
		}

		places.push(best);
	}

	return places;
};

const MOST_BANDS = 160;

/** Strips of ink side by side, from past one side of the picture to past the other. */
const bandsIn = (
	{ half, own, angle, random }: Omit<IBath, "places">,
	wide: number,
	inkNow: () => number,
): TInkStep[] => {
	const long = Math.hypot(...half) + PAST;
	const usual = Math.max(wide, (long * 2) / MOST_BANDS);
	const bands: TInkStep[] = [];

	for (let at = -long; at < long && bands.length < MOST_BANDS; ) {
		// Most are thin and a few broad, the more so the more unlike they are.
		const width = usual * lerp(1, 0.12 + 2.6 * random() ** 2.4, own.dropVariation);
		bands.push({ kind: "band", turn: angle, offset: at + width / 2, width, ink: inkNow() });
		at += width;
	}

	return bands;
};

/** Each falls where the ones after it will push it from, so they end up where they should. */
const fallingInto = (places: IBath["places"]): IBath["places"] => {
	const made = [...places];

	for (let i = made.length - 2; i >= 0; i--) {
		let [x, y] = made[i].at;

		for (let k = made.length - 1; k > i; k--) {
			const { at, reach } = made[k];
			const [dx, dy] = [x - at[0], y - at[1]];
			const left = Math.sqrt(Math.max(1 - reach ** 2 / (dx * dx + dy * dy), 0.05));
			[x, y] = [at[0] + dx * left, at[1] + dy * left];
		}

		made[i] = { ...made[i], at: [x, y] };
	}

	return made;
};

/** The drops of a sheet as they fall, and where they lie once all of them have. */
export const dropsOf = (
	options: Pick<TPatternSettings, "variant" | "count" | "size" | "colors" | "marbling">,
	unit: number,
	bath: Omit<IBath, "places">,
): { bands: TInkStep[]; drops: TInkStep[]; places: IBath["places"] } => {
	const { half, own, random } = bath;
	const style = styleOfMarbling(options.variant);
	const inks = Math.max(options.colors.length, 1);
	const layout = own.dropLayout === "auto" ? style.layout : own.dropLayout;
	const rings = own.ringCount === 0 ? style.rings : own.ringCount;
	const isBanded = layout === "bands";
	// Drops on bands are few, and lie on them as stones do.
	const count = clamp(Math.round(options.count / (isBanded ? 40 : 1)), 1, MOST_DROPS);
	const spots = placesIn(layout, Math.max(Math.round(count / rings), 1), bath);
	const apart = Math.sqrt((half[0] * half[1] * 4) / spots.length);
	const size = options.size / unit;
	const drops: Extract<TInkStep, { kind: "drop" }>[] = [];
	let last = 0;

	const nextInk = (chance: number) => {
		// The water's own color as often as asked, and never the same ink twice running.
		if (inks === 1) {
			return 0;
		}

		// With one ink, half of them, or there would be nothing but ink.
		if (last !== 0 && chance < (inks === 2 ? 0.35 + own.bareShare : own.bareShare)) {
			last = 0;

			return 0;
		}

		const other = 1 + (Math.floor(random() * 997) % (inks - 1));
		last = other === last && inks > 2 ? 1 + (other % (inks - 1)) : other;

		return last;
	};

	const lying = spots.map((at, i) => {
		const varied = lerp(1, 0.45 + random() * 1.5, own.dropVariation);
		// Drops that lie apart go by the room there is, the others by their size.
		const reach =
			layout === "grid"
				? apart * 0.4 * (options.size / 90) * lerp(1, 0.75 + random() * 0.4, own.dropVariation)
				: size * Math.sqrt(rings) * (layout === "ring" ? (i === 0 ? 2.3 : 0.8 * varied) : varied);

		return { at, reach };
	});
	const places = layout === "grid" ? fallingInto(lying) : lying;
	const isRinged = rings > 3;
	const starts = places.map(() => Math.floor(random() * 97));
	const bands = isBanded ? bandsIn(bath, size, () => nextInk(random())) : [];

	const dropped = (place: number, ring: number) => {
		const { at, reach } = places[place];
		const chance = random();
		const turn = starts[place] + Math.floor(ring / 2);
		const ringInk =
			inks === 1
				? 0
				: ring % 2 === (style.layout === "grid" ? 1 : 0)
					? 1 + (turn % (inks - 1))
					: inks > 2 && chance > own.bareShare * 5
						? 1 + ((turn + 1) % (inks - 1))
						: 0;
		// Rings take turns, water and ink; single drops are dealt.
		const ink = isRinged ? ringInk : nextInk(chance);
		const share = lerp(1, 0.35 + random() * 1.3, own.dropVariation * (rings > 1 ? 1 : 0));
		const [offX, offY] = [random() - 0.5, random() - 0.5];
		drops.push({
			kind: "drop",
			x: at[0] + (isRinged ? offX * reach * 0.05 : 0),
			y: at[1] + (isRinged ? offY * reach * 0.05 : 0),
			radius: Math.max((reach / Math.sqrt(rings)) * Math.sqrt(share), 0.0005),
			ink,
			isHollow: false,
		});
	};

	if (rings > 1 && layout !== "grid") {
		// Each place gets its next ring in turn, so none has only pushed the others away.
		for (let ring = 0; ring < rings; ring++) {
			places.forEach((_, place) => {
				dropped(place, ring);
			});
		}
	} else {
		places.forEach((_, place) => {
			for (let ring = 0; ring < rings; ring++) {
				dropped(place, ring);
			}
		});
	}

	// The first drops end up as hairs between later ones, once those cover the sheet a few times over.
	// Later ones feel nothing of them, so they're left out.
	const room = (half[0] * 2 + PAST * 2) * (half[1] * 2 + PAST * 2);
	let covered = 0;
	let kept = drops.length;

	while (kept > 0 && covered < room * 4) {
		kept--;
		covered += Math.PI * drops[kept].radius ** 2;
	}

	return {
		bands,
		drops: rings <= 3 ? drops.slice(kept) : drops,
		places: lying,
	};
};

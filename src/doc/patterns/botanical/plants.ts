import { seededRandom } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { roomIn } from "../shared/growth";
import { atShareOf } from "../shared/outlines";
import { throwOfId } from "../shared/shares";
import { heightOf, type IWrap, widthOf, wrapOf } from "../shared/wrap";

import { bandOf, planted, stemBetween, withEnd, withLeaves } from "./plantGrowing";
import { STYLES } from "./plantStyles";
import { roomOver } from "./plantsArranged";
import { filled } from "./plantsStrewn";
import { type IGarden, type IGrowing, type TBotanical } from "./plantTypes";

/** How near things in a layer may be to each other before they're drawn apart, as a share of a leaf. */
const APART = 0.2;

const setsApart = ({ garden: { things }, room, unit }: IGrowing) => {
	const sets: number[] = [];
	things.forEach((thing, index) => {
		const taken = new Set<number>();

		for (const { at, r, cover = r } of thing.rounds) {
			room.near(at, cover + unit * APART, ({ owner, r: thick, cover: wide }, off) => {
				const other = things[owner];

				if (
					other &&
					owner < index &&
					other.layer === thing.layer &&
					bandOf(other) === bandOf(thing) &&
					off + thick < cover + wide + unit * APART
				) {
					taken.add(sets[owner]);
				}
			});
		}

		let set = 0;

		while (taken.has(set)) {
			set++;
		}

		sets.push(set);
	});

	return sets;
};

const gardenGrown = (options: TPattern, wrap: IWrap | undefined): IGarden => {
	const { box, botanical: own, size, seed } = options;
	const style = STYLES[options.variant] ?? STYLES.trailing;
	// Grown as if it repeated even where it doesn't: nothing then stops short at an edge.
	const round = wrap ?? wrapOf(box, "straight");
	const unit = Math.min(size, Math.min(widthOf(box), heightOf(box)) * 0.8);
	const garden: IGarden = { stems: [], things: [], setsApart: () => [] };
	const growing: IGrowing = {
		options,
		own,
		unit,
		garden,
		round,
		isCut: style.isCut ?? false,
		lushness: style.lushness ?? 1,
		sky: style.isWhole ? box.minY : Number.NEGATIVE_INFINITY,
		opened: { count: 0, from: (seed * 0.377) % 1 },
		room: roomIn(box, unit, style.goesRound ? round : null, style.allowed?.(options, unit)),
		random: seededRandom(seed * 7919 + 101),
	};

	for (const plant of own.plants) {
		// By a throw of its own, so one more leaves the rest of the picture as it was.
		const thrown = seededRandom(seed * 7919 + throwOfId(plant.id));
		const alone = { ...growing, random: thrown, opened: { count: 0, from: thrown() } };
		const species = own.species.find(({ id }) => id === plant.speciesId) ?? own.species[0];
		const [root, tip] = [
			atShareOf(box, [plant.x, plant.y]),
			atShareOf(box, [plant.tipX, plant.tipY]),
		];
		const stem = stemBetween(growing, root, tip, plant.arch, { species, scale: plant.sizeScale });
		planted(alone, stem);
		// In a picture with a sky its flower stays in it: no larger than the room over its tip.
		const radius = Math.min(unit * plant.sizeScale, roomOver(growing, stem));
		withEnd(alone, stem, { radius, blooms: 9, isLeading: true });
		withLeaves(alone, stem, 0.1, 0.9);
	}

	style.lay(growing);
	filled(growing);
	let sets: number[] | null = null;
	garden.setsApart = () => {
		sets ??= setsApart(growing);

		return sets;
	};

	return garden;
};

/** Gardens lately grown, by the settings they grew from: a color, a breeze or a line grows nothing. */
const lately = new Map<string, IGarden>();

const MOST_KEPT = 6;

/** Everything a Botanical pattern grows, as it stands with no breeze. */
export const gardenOf = (options: TPattern, wrap: IWrap | undefined): IGarden => {
	const { box, size, stray, seed, angle, variant, botanical } = options;
	const { species, plants, fullness, overlap } = botanical;
	const own = { species, plants, fullness, overlap };
	const key = JSON.stringify([box, size, stray, seed, angle, variant, own, wrap?.steps]);
	const garden = lately.get(key) ?? gardenGrown(options, wrap);
	lately.delete(key);
	lately.set(key, garden);

	if (lately.size > MOST_KEPT) {
		lately.delete(lately.keys().next().value as string);
	}

	return garden;
};

/** What grows behind the rest: leaves alone, of the same plants, larger or smaller, by a throw of their own. */
export const shadowOf = (
	options: TPattern,
	shadow: TBotanical["shadows"][number],
	wrap: IWrap | undefined,
) => {
	const { botanical: own } = options;

	return gardenOf(
		{
			...options,
			size: options.size * shadow.sizeScale,
			seed: options.seed + 1 + throwOfId(shadow.id),
			botanical: {
				...own,
				species: own.species.map((one) => ({ ...one, flowers: [], berries: [], tendrils: [] })),
				plants: [],
				fullness: shadow.fullness,
				overlap: 0.1,
			},
		},
		wrap,
	);
};

import { type IGrowing, type TSpecies } from "./plantTypes";

/** One of a list by how often each comes up; `roll` is from 0 to 1. */
export const dealtFrom = <T extends { share: number }>(list: T[], roll: number): T => {
	const whole = list.reduce((sum, { share }) => sum + share, 0);
	let left = roll * whole;

	for (const one of list) {
		left -= one.share;

		if (left < 0) {
			return one;
		}
	}

	return list[list.length - 1];
};

/** One of a list, or none as often as their shares leave over. */
export const dealtOrNone = <T extends { share: number }>(list: T[], roll: number): T | null => {
	const whole = Math.max(
		list.reduce((sum, { share }) => sum + share, 0),
		1,
	);
	let left = roll * whole;

	for (const one of list) {
		left -= one.share;

		if (left < 0) {
			return one;
		}
	}

	return null;
};

/** So many of a list, dealt so that each comes up as evenly as its share allows. */
export const dealtInTurn = <T extends { share: number }>(
	list: T[],
	count: number,
	roll: number,
): T[] => {
	const whole = list.reduce((sum, { share }) => sum + share, 0) || 1;
	const owed = list.map(({ share }, i) => (share / whole) * (i === 0 ? roll : 1 - roll));

	return Array.from({ length: count }, () => {
		let next = 0;
		list.forEach(({ share }, i) => {
			owed[i] += share / whole;

			if (owed[i] > owed[next] + 1e-9) {
				next = i;
			}
		});
		owed[next] -= 1;

		return list[next];
	});
};

export const flowering = (list: TSpecies[]) => {
	const some = list.filter(({ flowers }) => flowers.length > 0);

	return some.length > 0 ? some : list;
};

/** What grows on each of the main stems: of only a few, one flowers if anything does. */
export const dealtStems = ({ own, random }: Pick<IGrowing, "own" | "random">, count: number) => {
	const dealt = dealtInTurn(own.species, count, random());
	const [first] = flowering(own.species);

	return dealt.some(({ flowers }) => flowers.length > 0) || count === 0
		? dealt
		: [first, ...dealt.slice(1)];
};

export const MOST_THINGS = 3600;

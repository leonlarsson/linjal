import type { TBlockLook, TSets } from "#/doc/pixels/blockKit";
import { blocksHere, type TBlockKit } from "#/doc/pixels/blockLoader";

/** How long a block has been left as it is before its other looks are begun. */
const RESTS_FOR = 250;
/** The most made for one block: a building takes up to a second and a few megabytes. */
const MOST = 12;

/** A quarter further round, from wherever it is: the four sides whose edges run cleanest. */
export const nextTurn = (turn: number) => ((Math.floor(turn / 90) + 1) * 90) % 360;

/** The looks one click away: the other choices and switches of a block, and it flipped. */
const looksNextTo = (kit: TBlockKit, look: TBlockLook) => {
	const recipe = kit.blockOf(look.block);

	if (!recipe) {
		return [];
	}

	const sets = look.sets as TSets;
	const values = kit.valuesOfPlaced(recipe, { ...look, sets });
	const idle = kit.idleSettingsOf(recipe, look.version, sets);
	const withSet = (id: string, value: string | boolean): TBlockLook => ({
		...look,
		sets: { ...look.sets, [id]: value },
	});
	const looks = kit.settingsOf(recipe, look.version).flatMap((setting) => {
		if (idle.has(setting.id)) {
			return [];
		}

		const now = values[setting.id];

		if (setting.kind === "choice") {
			return setting.choices
				.filter(({ id }) => id !== now)
				.map(({ id }) => withSet(setting.id, id));
		}

		return setting.kind === "switch" ? [withSet(setting.id, !now)] : [];
	});
	const turned = recipe.solid
		? [{ ...look, sets: { ...look.sets, turn: nextTurn(Number(values.turn)) } }]
		: [];

	return [...turned, ...looks, { ...look, isFlipped: !look.isFlipped }].slice(0, MOST);
};

/** The block whose other angles are made ahead; null while none is looked at. */
let turning: TBlockLook | null = null;
/** One worker at least is left to what's asked for, where there are enough. */
const LANES = typeof navigator !== "undefined" && navigator.hardwareConcurrency > 3 ? 2 : 1;
let isMakingTurns: Promise<unknown> | null = null;

const makeTurns = async () => {
	while (turning && (await blocksHere()?.makeOneAhead(turning))) {
		// The next is asked for as the block stands by now.
	}
};

/** Makes a block's rough looks from other angles, the nearest to how it stands first, as long as it's looked at. */
const makeTurnsAhead = async () => {
	isMakingTurns ??= Promise.all(Array.from({ length: LANES }, makeTurns)).finally(() => {
		isMakingTurns = null;
	});
	await isMakingTurns;
};

/**
 * Builds what a picked block would be with each other choice while it's looked at, so choosing one shows
 * it at once. One at a time, which leaves the other workers to what's asked for. Gives back how to stop.
 */
export const buildLooksAhead = (look: TBlockLook) => {
	let isStopped = false;
	// While it's turned what's being made goes on, by where it has come to.
	turning = look;
	const timer = setTimeout(async () => {
		const kit = blocksHere();
		await makeTurnsAhead();

		for (const next of kit ? looksNextTo(kit, look) : []) {
			if (isStopped) {
				return;
			}

			await kit?.buildAhead(next);
		}
	}, RESTS_FOR);

	return () => {
		isStopped = true;
		turning = null;
		clearTimeout(timer);
	};
};

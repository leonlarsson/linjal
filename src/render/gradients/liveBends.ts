import { lengthOf, stirredUpTo, wayOf } from "#/doc/gradients/gradientBends";
import type { TGradientBend } from "#/doc/gradients/gradientSchema";
import { prefersCalm } from "#/lib/calm";
import { distance, lerpVec, type TVec } from "#/lib/math";

const BEND_PARTS = ["x", "y", "toX", "toY", "reach", "turn", "growth"] as const;

type TParts = Record<(typeof BEND_PARTS)[number], number>;

interface ILiveBend {
	/** As it was last set. */
	bend: TGradientBend;
	now: TParts;
	speed: TParts;
	/** Where it's going: a bend that was taken away goes back to doing nothing, and is dropped there. */
	to: TParts;
	/** The way of a stir as it's seen, and how far along that the liquid has come. */
	way: TVec[];
	stirred: number;
	isGoing: boolean;
}

/** In hand it's close behind the finger; let go of, it swings a little before it's still. */
const HELD = { pull: 620, drag: 44 };
const LOOSE = { pull: 190, drag: 15 };

/** How much of what's left of a stir goes by in a second: in hand, flowing on, and flowing back. */
const FLOW = { held: 26, loose: 4.2, back: 7 };
/** How far from there, in the picture's own units, is as good as there. */
const FINE = 0.0015;

const partsOf = (bend: TGradientBend) =>
	({
		...Object.fromEntries(BEND_PARTS.map((part) => [part, bend[part]])),
		growth: Math.log(bend.growth),
	}) as TParts;

const stillPart = () => Object.fromEntries(BEND_PARTS.map((part) => [part, 0])) as TParts;

/** The same place taken hold of, with nothing done to it. */
const undoneOf = (parts: TParts, { kind }: TGradientBend): TParts => ({
	...parts,
	reach: kind === "drop" ? 0 : parts.reach,
	toX: parts.x,
	toY: parts.y,
	turn: 0,
	growth: 0,
});

/** How far from settled a bend may be when it's as good as still. */
const isStill = ({ now, speed, to }: ILiveBend) =>
	BEND_PARTS.every((part) => {
		const fine = part === "turn" ? 0.08 : 0.0006;

		return Math.abs(now[part] - to[part]) < fine && Math.abs(speed[part]) < fine * 8;
	});

/** Flows a stir on along its way, or back where it was taken away; says whether it's there. */
const flowOn = (live: ILiveBend, ms: number, isHeld: boolean, glides: number) => {
	const way = wayOf(live.bend);
	const isMoved = live.way.some((place, i) => i < way.length - 1 && distance(place, way[i]) > FINE);
	const before = lengthOf(live.way);
	// Moved as a whole it goes along with the picture, and is as much stirred as it was.
	live.way = isMoved ? live.way.map((place, i) => lerpVec(place, way[i], glides)) : way;

	if (isMoved && before > 0) {
		live.stirred *= lengthOf(live.way) / before;
	}

	const goal = live.isGoing ? 0 : lengthOf(live.way);
	const flow = live.isGoing ? FLOW.back : isHeld ? FLOW.held : FLOW.loose;
	const left = goal - live.stirred;
	const isThere = Math.abs(left) < FINE;
	live.stirred = isThere ? goal : live.stirred + left * (1 - Math.exp((-flow * ms) / 1000));

	return isThere && !isMoved;
};

/** The bends of a gradient on their way to what they're set to: they spring, and stirs flow. */
export const createLiveBends = () => {
	let bends = new Map<string, ILiveBend>();
	const show = (next: TGradientBend[], isOther: boolean) => {
		// What each one does depends on those before it, so one on its way out keeps its place.
		const order = next.map(({ id }) => id);
		let place = -1;

		for (const id of isOther ? [] : bends.keys()) {
			const at = order.indexOf(id);
			place = at >= 0 ? at : place + 1;

			if (at < 0) {
				order.splice(place, 0, id);
			}
		}

		const byId = new Map(next.map((bend) => [bend.id, bend]));
		bends = new Map(
			order.flatMap((id): [string, ILiveBend][] => {
				const bend = byId.get(id);
				const known = isOther ? undefined : bends.get(id);

				if (!bend) {
					return known
						? [[id, { ...known, to: undoneOf(known.to, known.bend), isGoing: true }]]
						: [];
				}

				const to = partsOf(bend);
				const way = wayOf(bend);

				if (!known) {
					const now = isOther ? to : undoneOf(to, bend);
					const stirred = isOther ? lengthOf(way) : 0;

					return [[id, { bend, now, speed: stillPart(), to, way, stirred, isGoing: false }]];
				}

				const kept = known.way.slice(0, way.length);
				const grown = way.length > kept.length ? kept.slice(0, -1) : kept;

				return [
					[id, { ...known, bend, to, way: [...grown, ...way.slice(grown.length)], isGoing: false }],
				];
			}),
		);
	};
	/** Goes on by so many ms, and says whether all of them are still. */
	const goOn = (ms: number, isHeld: boolean, glides: number) => {
		let isThere = true;
		const isCalm = prefersCalm();
		const { pull, drag } = isHeld ? HELD : LOOSE;
		// In short steps, or one late frame would throw it off.
		const steps = Math.ceil(ms / 8);
		const step = ms / steps / 1000;

		for (const [id, live] of bends) {
			if (isCalm) {
				live.now = { ...live.to };
				live.speed = stillPart();
				live.way = wayOf(live.bend);
				live.stirred = live.isGoing ? 0 : lengthOf(live.way);
			}

			for (let i = 0; i < steps; i++) {
				for (const part of BEND_PARTS) {
					live.speed[part] +=
						((live.to[part] - live.now[part]) * pull - live.speed[part] * drag) * step;
					live.now[part] += live.speed[part] * step;
				}
			}

			const hasFlowed = live.bend.kind !== "stir" || flowOn(live, ms, isHeld, glides);

			if (!isStill(live) || !hasFlowed) {
				isThere = false;
			} else if (live.isGoing) {
				bends.delete(id);
			} else {
				live.now = { ...live.to };
				live.speed = stillPart();
			}
		}

		return isThere;
	};
	const now = (): TGradientBend[] =>
		[...bends.values()].map(({ bend, now: parts, way, stirred }) => {
			if (bend.kind !== "stir") {
				return { ...bend, ...parts, growth: Math.exp(parts.growth) };
			}

			const [[x, y], [toX, toY]] = [way[0], way[way.length - 1]];
			const seen = { ...bend, x, y, toX, toY, path: way.slice(1, -1), reach: parts.reach };

			return stirred < lengthOf(way) ? stirredUpTo(seen, stirred) : seen;
		});

	return { show, goOn, now };
};

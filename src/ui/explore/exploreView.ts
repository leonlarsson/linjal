import type { TVariationWay } from "#/doc/patterns/variations";
import { spanOf } from "#/editor/canvas/pinch";
import {
	hereOf,
	type IExploreStep,
	type ITrail,
	shapeOf,
	type TSix,
	trailAt,
	trailTo,
	wallKeyOf,
} from "#/editor/explore/explore";
import type { TVec } from "#/lib/math";
import type { TExploreMade, TExploreStudio, TExploreWish } from "#/render/pictures/exploreStudio";

import {
	draggedTo,
	fillOf,
	type IPlace,
	type IPose,
	type IWallPlaces,
	nearestTo,
	nextThatWay,
	posesAt,
	type TAim,
} from "./exploreMotion";
import { wheelTurns } from "./exploreWheel";

/**
 * Explore's camera: which wall it's at, what it's on the way to and how far along, moved by the
 * wheel, fingers, a drag, a click and the keys alike. Each frame it only moves the pictures that
 * are there (`transform` and `opacity`, which take no layout and no drawing); the page is drawn
 * again just when there are other pictures to move. Whatever is done halfway goes on from where
 * things are: nothing on screen ever jumps to a place (`eases`).
 */

/** Where a picture is laid out on its wall: in the middle, or one of the six. */
export type TSpot = "middle" | number;

/** One picture on the page: which it is, and on which of the two walls it moves between. */
export interface ITile {
	step: IExploreStep;
	spot: TSpot;
	/** On the wall it's at, on the one it's going to, or in the middle of one it's swapped for. */
	on: "here" | "next" | "swapped";
}

export interface IExploreShown {
	trail: ITrail;
	tiles: ITile[];
	/** Not on its way anywhere. */
	isResting: boolean;
	/** The one in the middle is alone, across the whole window. */
	isFilled: boolean;
	/** Which of the pictures the pointer is at, or null. */
	pointedId: string | null;
}

interface IViewOptions {
	studio: TExploreStudio;
	opening: ITrail;
	/** Whether less motion is asked for: then it's simply there. */
	isCalm: () => boolean;
	onChange: () => void;
}

/** How many of the walls behind it the page shows the way back to. */
export const SHOWN_BEHIND = 5;

/** How quickly it comes to where it's going, per second: a spring with no swing in it. */
const SPEED = { hand: 22, wheel: 13, click: 6.6, settle: 8.5 };
/** So far along it has as good as arrived, and what's done next is done from there. */
const ARRIVED = 0.985;
const MOSTLY_THERE = 0.6;
/** Let go of with the wheel this little of the way along, it goes the rest by itself. */
const LEAST_BEGUN = 0.1;
const LEAST_DRAGGED = 0.2;
/** How long after the last turn of the wheel it goes on by itself, in ms. */
const WHEEL_REST = 130;
/** At each wall it waits for a new scroll, or this long, so none is flown past. */
const PAUSE_AT_WALL = 320;
/**
 * How long after it has come somewhere it's said to rest, in ms. What waits for that (the finest
 * picture, the bars, the browser's history) takes longer than a frame, and would be seen as a
 * hitch while the last of the way is still gone.
 */
const RESTS_AFTER = 180;
/** How far out past the first wall it gives before it comes back. */
const GIVE = 0.07;
/** How long a picture takes to come up once it's made, and what's left of a jump to go, in ms. */
const COMES_UP = 460;
const EASES = 110;

/** What's left of the way from where something was seen to where it is now. */
interface IOffset {
	x: number;
	y: number;
	/** As a share of its width, on a scale where halves and doubles are as far. */
	zoom: number;
}

export const openExploreView = ({ studio, opening, isCalm, onChange }: IViewOptions) => {
	let trail = opening;
	let aim: TAim | null = null;
	/** What will be in the middle of the wall it's on the way to, or has come out from. */
	let toward: IExploreStep | null = null;
	let t = 0;
	let velocity = 0;
	let goal = 0;
	let speed = SPEED.settle;
	let pointer: TVec | null = null;
	let pointedId: string | null = null;
	let shown: IExploreShown;
	let frame = 0;
	let lastFrame = 0;
	let settling: ReturnType<typeof setTimeout> | undefined;
	const turns = wheelTurns();
	let restsFrom = 0;
	let resting: ReturnType<typeof setTimeout> | undefined;
	let stage: HTMLElement | null = null;
	const elements = new Map<string, HTMLElement>();
	const measured = new Map<string, IWallPlaces>();
	const offsets = new Map<string, IOffset>();
	const lastPoses = new Map<string, IPose>();
	/** When each picture was first there to be seen. */
	const since = new Map<string, number>();

	const here = () => hereOf(trail);
	const isFilled = () => aim?.kind === "fill" && t > MOSTLY_THERE && goal === 1;
	const sixHere = (): TSix => studio.sixOf(here());
	const isThere = (place: number) => {
		const step = sixHere()[place];

		return !!step && since.has(step.id);
	};
	const nextStep = () => (aim && aim.kind !== "fill" ? toward : null);

	/**
	 * The one that's pointed at, which is likely where someone goes next: its own six are put on the
	 * page unseen while nothing moves, as doing it on setting off is felt on a slow computer.
	 */
	const pointedStep = () =>
		aim ? null : (sixHere().find((one) => one && one.id === pointedId) ?? null);

	const tilesNow = (): ITile[] => {
		const next = nextStep() ?? pointedStep();
		const roundOf = (step: IExploreStep, on: ITile["on"]): ITile[] =>
			studio.sixOf(step).flatMap((one, spot) => (one ? [{ step: one, spot, on }] : []));
		const tiles: ITile[] = [
			{ step: here(), spot: "middle", on: "here" },
			...roundOf(here(), "here"),
			...(next && aim?.kind === "swap"
				? [{ step: next, spot: "middle", on: "swapped" } as const]
				: []),
			...(next ? roundOf(next, "next") : []),
		];

		// Once each, wherever it turns up first.
		return tiles.filter(
			({ step }, index) => tiles.findIndex((other) => other.step.id === step.id) === index,
		);
	};

	const isResting = () =>
		performance.now() >= restsFrom && (!aim || (aim.kind === "fill" && t === 1 && goal === 1));

	const tell = () => {
		shown = {
			trail,
			tiles: tilesNow(),
			isResting: isResting(),
			isFilled: isFilled(),
			pointedId,
		};
		onChange();
	};

	/** Tells the page when it has set off, come to rest or come to fill the window. */
	const tellOfRest = () => {
		if (shown.isResting !== isResting() || shown.isFilled !== isFilled()) {
			tell();
		}
	};

	const comeTo = () => {
		restsFrom = performance.now() + RESTS_AFTER;
		clearTimeout(resting);
		// A little over, as a timer may be early.
		resting = setTimeout(tell, RESTS_AFTER + 4);
	};

	/** What there is to draw, what's nearest first. */
	const ask = () => {
		const wishes: TExploreWish[] = [];
		const next = nextStep();
		const pointed = sixHere().find((one) => one?.id === pointedId);

		// Nothing is worked out on the first wall until someone moves.
		if (!pointed && !aim && trail.steps.length === 1 && !here().differsIn) {
			studio.want([]);

			return;
		}

		const roundOf = (step: IExploreStep) => {
			wishes.push({ what: "six", step });

			for (const one of studio.sixOf(step)) {
				if (one) {
					wishes.push({ what: "small", step: one });
				}
			}
		};

		if (next) {
			wishes.push({ what: "small", step: next });
			roundOf(next);
			wishes.push({ what: "large", step: next });
		}

		wishes.push({ what: "small", step: here() }, { what: "large", step: here() });
		roundOf(here());

		if (pointed && pointed !== next) {
			roundOf(pointed);
			wishes.push({ what: "large", step: pointed });
		}

		const before = trail.steps[trail.at - 1];

		if (before) {
			wishes.push({ what: "small", step: before });
			roundOf(before);
		}

		wishes.push(
			...trail.steps
				.slice(Math.max(trail.at - SHOWN_BEHIND, 0), trail.at)
				.map((step) => ({ what: "small" as const, step })),
		);
		studio.want(wishes);
	};

	const placesOf = (step: IExploreStep): IWallPlaces | null => {
		const shape = shapeOf(step.picture);
		const key = shape.toFixed(4);
		const known = measured.get(key);

		if (known || !stage) {
			return known ?? null;
		}

		const wall = stage.querySelector<HTMLElement>(`[data-places="${key}"]`);

		if (!wall || stage.clientWidth === 0) {
			return null;
		}

		const room = stage.getBoundingClientRect();
		const [middle, ...six] = [...wall.children].map((child): IPlace => {
			const { left, top, width, height } = child.getBoundingClientRect();

			return { x: left + width / 2 - room.left, y: top + height / 2 - room.top, width };
		});
		const places = {
			room: { width: stage.clientWidth, height: stage.clientHeight },
			shape,
			middle,
			six,
		};
		measured.set(key, places);
		const pixels = Math.min(window.devicePixelRatio || 1, 2);
		studio.setWidths({
			// Fine enough to come a good way closer, or all of it, before the large one is there.
			small: Math.min(
				Math.max(Math.round(Math.min(six[0].width * 1.9, middle.width) * pixels), 320),
				1280,
			),
			large: Math.min(Math.round(fillOf(places).width * pixels), 2560),
		});

		return places;
	};

	/** Where every picture is meant to be now, by its id, and the place it's laid out in. */
	const posesNow = () => {
		const places = placesOf(here());
		const next = nextStep();
		const other = aim?.kind === "swap" && next ? placesOf(next) : places;

		if (!places || !other) {
			return null;
		}

		const poses = posesAt(places, aim, t, other);

		return tilesNow().map(({ step, spot, on }) => {
			const wall = on === "here" ? places : other;
			const laid = spot === "middle" ? wall.middle : wall.six[spot];
			const pose =
				on === "swapped"
					? (poses.swapped as IPose)
					: spot !== "middle"
						? (on === "here" ? poses.six : poses.next)[spot]
						: // The same pattern with others round it only stays where it is.
							aim?.kind === "swap" && next?.id === step.id
							? { ...poses.middle, opacity: 1 }
							: poses.middle;

			return { step, laid, pose, on, spot };
		});
	};

	/** Puts every picture where it is now. */
	const write = (now: number, passed: number) => {
		const places = placesOf(here());
		const poses = posesNow();

		if (!places || !poses) {
			return false;
		}

		let isEasing = false;
		const left = Math.exp(-passed / EASES);
		const written = new Set<string>();

		for (const { step, laid, pose, on, spot } of poses) {
			const element = elements.get(step.id);

			if (!element) {
				continue;
			}

			if (!pose) {
				element.style.visibility = "hidden";
				continue;
			}

			written.add(step.id);
			const isMade = spot === "middle" || element.dataset.made !== undefined;

			if (isMade && !since.has(step.id)) {
				// What's there from the start doesn't come up, and nor does what no one is near enough to see.
				since.set(step.id, spot === "middle" || isCalm() ? now - COMES_UP : now);
			}

			const seenFor = isMade ? (now - (since.get(step.id) ?? now)) / COMES_UP : 0;
			const up = 1 - (1 - Math.min(Math.max(seenFor, 0), 1)) ** 3;

			if (isMade && up < 1) {
				isEasing = true;
			}

			const offset = offsets.get(step.id);
			let { x, y, width } = pose;

			if (offset) {
				offset.x *= left;
				offset.y *= left;
				offset.zoom *= left;

				if (Math.abs(offset.x) + Math.abs(offset.y) + Math.abs(offset.zoom) * width < 0.25) {
					offsets.delete(step.id);
				} else {
					x += offset.x;
					y += offset.y;
					width *= Math.exp(offset.zoom);
					isEasing = true;
				}
			}

			const opacity = pose.opacity * up;
			// Coming up, it's a little smaller than it'll be.
			const scale = (width / laid.width) * (0.94 + 0.06 * up);
			lastPoses.set(step.id, { x, y, width, opacity });
			const { style } = element;
			const isSeen = opacity > 0.004;
			style.visibility = isSeen ? "visible" : "hidden";

			if (isSeen) {
				style.opacity = opacity > 0.996 ? "1" : opacity.toFixed(3);
				const [moveX, moveY] = [x - laid.x, y - laid.y];
				const isLaid = Math.abs(moveX) + Math.abs(moveY) < 0.01 && Math.abs(scale - 1) < 0.0001;
				style.transform = isLaid
					? "none"
					: `translate(${moveX.toFixed(2)}px, ${moveY.toFixed(2)}px) scale(${scale.toFixed(5)})`;
			}

			// What's gone into is over everything, and its own six come out from behind it.
			const isGoneTo = aim?.kind === "six" ? spot === aim.place && on === "here" : on === "swapped";
			style.zIndex = isGoneTo ? "4" : on === "next" ? "3" : spot === "middle" ? "2" : "1";
			// The large picture, made much smaller, would shimmer: from there on it's the small one.
			const fine = element.querySelector<HTMLElement>("[data-fine]");

			if (fine) {
				const share = (width / places.middle.width - 0.45) / 0.3;
				fine.style.opacity = Math.min(Math.max(share, 0), 1).toFixed(2);
			}
		}

		for (const id of lastPoses.keys()) {
			if (!written.has(id)) {
				lastPoses.delete(id);
				offsets.delete(id);
			}
		}

		return isEasing;
	};

	/**
	 * Changes where things are meant to be (another wall, another aim) without anything on screen
	 * moving for it: what each is off by is gone little by little.
	 */
	const eased = (change: () => void) => {
		const before = new Map(lastPoses);
		change();

		if (isCalm()) {
			offsets.clear();

			return;
		}

		for (const { step, pose } of posesNow() ?? []) {
			const was = before.get(step.id);

			if (was && pose) {
				offsets.set(step.id, {
					x: was.x - pose.x,
					y: was.y - pose.y,
					zoom: Math.log(was.width / pose.width),
				});
			}
		}
	};

	/** Makes the wall it's coming to the one it's at. */
	const land = () => {
		const next = nextStep();

		if (!next) {
			return;
		}

		eased(() => {
			trail = trailTo(trail, next);
			aim = null;
			toward = null;
			t = 0;
			velocity = 0;
		});
		goal = 0;
		comeTo();
		turns.pause(performance.now() + PAUSE_AT_WALL);
		repoint();
		ask();
		tell();
	};

	/** Back on the wall it was leaving, or come out to it, at rest. */
	const stayHere = () => {
		turns.pause(performance.now() + PAUSE_AT_WALL);
		comeTo();
		aim = null;
		toward = null;
		t = 0;
		goal = 0;
		velocity = 0;
		repoint();
		ask();
		tell();
	};

	const tick = (now: number) => {
		frame = 0;
		const passed = Math.min(now - lastFrame, 50);
		lastFrame = now;

		if (t !== goal || velocity !== 0) {
			if (isCalm()) {
				// Nothing on the way is shown: only where it ends.
				t = goal === 0 || goal === 1 ? goal : t;
				velocity = 0;
			} else {
				// A spring that never swings, worked out exactly, so it's the same at any frame rate.
				const seconds = passed / 1000;
				const off = t - goal;
				const pull = velocity + speed * off;
				const fall = Math.exp(-speed * seconds);
				t = goal + (off + pull * seconds) * fall;
				velocity = (velocity - pull * speed * seconds) * fall;

				if (Math.abs(t - goal) < 0.0006 && Math.abs(velocity) < 0.01) {
					t = goal;
					velocity = 0;
				}
			}

			if (nextStep() && goal >= 1 && t >= ARRIVED) {
				land();

				if (isCalm()) {
					stage?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
				}
			} else if (t === goal && goal === 0 && aim) {
				stayHere();
			} else if (t === goal && goal === 1) {
				// It fills the window: the same scroll goes no further, only another one.
				turns.pause(Number.POSITIVE_INFINITY);
				comeTo();
				ask();
				tell();
			}
		}

		tellOfRest();
		const isEasing = write(now, passed);

		if (isEasing || t !== goal || velocity !== 0) {
			wake();
		}
	};

	const wake = () => {
		if (!frame) {
			// After a rest the first frame has no time behind it.
			if (performance.now() - lastFrame > 60) {
				lastFrame = performance.now();
			}

			frame = requestAnimationFrame(tick);
		}
	};

	const goTo = (next: number, by: number) => {
		clearTimeout(settling);
		goal = next;
		speed = by;
		wake();
	};

	/** On its way to something else, from wherever it is. */
	const aimAt = (next: TAim, step: IExploreStep | null = null) => {
		if (aim && t > MOSTLY_THERE && nextStep() && goal > 0) {
			land();
		}

		const isSame =
			aim?.kind === next.kind &&
			(aim.kind !== "six" || (next.kind === "six" && aim.place === next.place));

		if (!isSame) {
			eased(() => {
				aim = next;
				// A step gone again keeps what it was, such as what its six differ in.
				toward = step ?? (next.kind === "six" ? (sixHere()[next.place] ?? null) : null);
				t = 0;
				velocity = 0;
			});
		}

		ask();
		tell();
	};

	/** What the pointer is at, once the view rests. */
	const repoint = () => {
		const places = placesOf(here());
		let found: string | null = null;

		if (pointer && places && !aim) {
			const at = nearestTo(places, pointer[0], pointer[1], isThere);
			found = at.kind === "six" ? (sixHere()[at.place]?.id ?? null) : here().id;
		}

		if (found !== pointedId) {
			pointedId = found;

			return true;
		}

		return false;
	};

	const aimAtPointer = () => {
		const places = placesOf(here());

		if (places) {
			const { room } = places;
			const [x, y] = pointer ?? [room.width / 2, room.height / 2];
			aimAt(nearestTo(places, x, y, isThere));
		}
	};

	/** Starts back out to a wall on the trail, from this one: the one before unless told. */
	const startOut = (at = trail.at - 1) => {
		if (at < 0) {
			return false;
		}

		const from = here();
		eased(() => {
			trail = trailAt(trail, at);
			const place = sixHere().findIndex((one) => one?.id === from.id);
			aim = place >= 0 ? { kind: "six", place } : { kind: "swap" };
			toward = from;
			t = 1;
			goal = 1;
			velocity = 0;
		});
		ask();
		tell();

		return true;
	};

	/** Another six round the one that fills the window, while they're out of sight. */
	const turn = () => {
		trail = trailTo(trail, { ...here(), turn: here().turn + 1 });
		ask();
		tell();
	};

	/** How much of the way to where it's going one zoom is: this many times as large. */
	const shareOf = (zoomBy: number) => {
		const places = placesOf(here());

		if (!places) {
			return 0;
		}

		const whole =
			aim?.kind === "fill"
				? fillOf(places).width / places.middle.width
				: aim?.kind === "six"
					? places.middle.width / places.six[aim.place].width
					: 2.5;

		// One nearly as large as the middle one takes as much of a scroll to go into as a small one.
		return Math.log(zoomBy) / Math.log(Math.max(whole, aim?.kind === "six" ? 2.8 : 1.3));
	};

	/** Closer or further by so many times, as the wheel or two fingers ask. */
	const zoom = (zoomBy: number, by: number) => {
		if (!aim || (Math.abs(t) < 0.02 && goal < 0.02)) {
			if (zoomBy > 1) {
				aimAtPointer();
			} else if (!startOut()) {
				// Nothing's further out: it gives a little and comes back.
				aim = { kind: "fill" };
				goal = Math.max(goal + shareOf(zoomBy), -GIVE);
				speed = by;
				wake();

				return;
			}
		}

		if (aim?.kind === "fill" && t === 1 && goal === 1 && zoomBy > 1) {
			turn();
			turns.pause(performance.now() + PAUSE_AT_WALL * 2);
			goTo(0, SPEED.settle);

			return;
		}

		const least = aim?.kind === "fill" && trail.at === 0 ? -GIVE : 0;
		goal = Math.min(Math.max(goal + shareOf(zoomBy), least), 1);
		speed = by;
		wake();
	};

	const wheel = (zoomBy: number) => {
		if (!turns.isAsked(Math.abs(Math.log(zoomBy)), performance.now())) {
			return;
		}

		const wasFilled = isFilled();
		zoom(zoomBy, SPEED.wheel);
		clearTimeout(settling);

		if (wasFilled && zoomBy > 1) {
			return;
		}

		settling = setTimeout(() => {
			if (aim) {
				const isOut = goal < 0 || (zoomBy < 1 && goal < 1 - LEAST_BEGUN);
				goTo(isOut || goal < LEAST_BEGUN ? 0 : 1, SPEED.settle);
			}
		}, WHEEL_REST);
	};

	/** Goes to one of the pictures there are; the one in the middle comes closer, or back. */
	const press = (id: string) => {
		if (id === here().id && (!aim || aim.kind === "fill")) {
			if (isFilled() || (aim?.kind === "fill" && goal === 1)) {
				goTo(0, SPEED.click);
			} else {
				aimAt({ kind: "fill" });
				goTo(1, SPEED.click);
			}

			tell();

			return;
		}

		if (nextStep()?.id === id) {
			goTo(1, SPEED.click);

			return;
		}

		const isOnNext = tilesNow().some(({ step: one, on }) => one.id === id && on === "next");

		if (isOnNext) {
			land();
		}

		const place = sixHere().findIndex((one) => one?.id === id);

		if (place >= 0) {
			aimAt({ kind: "six", place });
			goTo(1, SPEED.click);
		}
	};

	/** Which picture lies that way from one of them: from the middle, unless told. */
	const besideOf = (id: string | null, way: "left" | "right" | "up" | "down") => {
		const places = placesOf(here());
		const steps = [here(), ...sixHere()];

		if (!places || aim) {
			return null;
		}

		const to = nextThatWay(
			[places.middle, ...places.six],
			Math.max(
				steps.findIndex((step) => step?.id === id),
				0,
			),
			way,
			(index) => index === 0 || isThere(index - 1),
		);

		return to === null ? null : (steps[to]?.id ?? null);
	};

	/** On to the one beside the middle that way, as a click on it goes; all but there, from there. */
	const goBeside = (way: "left" | "right" | "up" | "down") => {
		if (aim && aim.kind !== "fill" && goal > 0 && t > MOSTLY_THERE) {
			land();
		}

		const id = besideOf(null, way);

		if (id) {
			press(id);
		}
	};

	const letGoOfAim = () => {
		if (aim) {
			eased(() => {
				aim = null;
				toward = null;
				t = 0;
				velocity = 0;
			});
		}
	};

	/** One step back out: from a closer look to the wall, from a wall to the one before. */
	const back = () => {
		if (aim && goal > 0) {
			// Halfway in, it turns round.
			if (aim.kind === "fill" || t < MOSTLY_THERE) {
				goTo(0, SPEED.click);
				tell();

				return true;
			}

			land();
		}

		// Halfway out already: that wall is taken as reached, and it goes on from there.
		letGoOfAim();

		if (!startOut()) {
			return false;
		}

		goTo(0, SPEED.click);

		return true;
	};

	/** To any place on the trail: back out, or in again the way it was gone. */
	const travel = (at: number) => {
		const wanted = trail.steps[at];

		if (!wanted || at === trail.at) {
			return;
		}

		letGoOfAim();

		if (at < trail.at) {
			startOut(at);
			goTo(0, SPEED.click);

			return;
		}

		// From the wall before it, whichever wall that's seen from.
		eased(() => {
			trail = trailAt(trail, at - 1);
		});
		const place = sixHere().findIndex((one) => one?.id === wanted.id);
		aimAt(place >= 0 ? { kind: "six", place } : { kind: "swap" }, wanted);
		goTo(1, SPEED.click);
	};

	/** The wall it's at with six round it that all differ in this, or in a bit of all. */
	const differIn = (way: TVariationWay | undefined) => {
		if (aim && aim.kind !== "fill") {
			if (goal > 0 && t > MOSTLY_THERE) {
				land();
			} else {
				letGoOfAim();
			}
		}

		const step = { ...here(), differsIn: way };

		if (wallKeyOf(step) === wallKeyOf(here())) {
			return;
		}

		if (isFilled()) {
			// The six are out of sight, so they're simply others once it's back.
			trail = trailTo(trail, step);
			ask();
			tell();
			goTo(0, SPEED.click);

			return;
		}

		letGoOfAim();
		aimAt({ kind: "swap" }, step);
		goTo(1, SPEED.click);
	};

	const drag = (dx: number, dy: number) => {
		const places = placesOf(here());

		if (!places || isFilled()) {
			return;
		}

		const to = draggedTo(places, dx, dy, isThere);

		if (!to) {
			if (aim) {
				goTo(0, SPEED.hand);
			}

			return;
		}

		if (aim?.kind !== "six" || aim.place !== to.place) {
			aimAt({ kind: "six", place: to.place });
		}

		goTo(Math.min(to.share, 0.97), SPEED.hand);
	};

	// What the page was sent with is there already, and doesn't come up.
	for (const step of [here(), ...sixHere()]) {
		if (step) {
			since.set(step.id, Number.NEGATIVE_INFINITY);
		}
	}

	tell();

	return {
		get shown() {
			return shown;
		},
		/** The room everything's in, once the page has it. */
		openIn: (element: HTMLElement | null) => {
			stage = element;

			if (element) {
				ask();
				wake();
			}
		},
		register: (id: string, element: HTMLElement | null) => {
			if (element) {
				elements.set(id, element);
			} else {
				elements.delete(id);
			}
		},
		/** The page has other pictures on it, so they're put where they belong before they're seen. */
		place: () => {
			if (write(performance.now(), 0)) {
				wake();
			}
		},
		/** Goes on from another trail: the page's own was the first wall, as the server drew it. */
		openAt: (next: ITrail) => {
			trail = next;
			stayHere();
			turns.resume();
			restsFrom = 0;
			tell();
		},
		resized: () => {
			measured.clear();
			offsets.clear();
			wake();
			write(performance.now(), 0);
		},
		/**
		 * Something was made. On the way somewhere the page is only drawn again for what shows there:
		 * the rest waits until it's come.
		 */
		made: (made: TExploreMade) => {
			ask();
			const walls = [here(), nextStep()].flatMap((step) => (step ? [wallKeyOf(step)] : []));
			const isShown =
				made.what === "six"
					? walls.includes(made.wall)
					: made.what === "small" && shown.tiles.some(({ step }) => step.id === made.id);

			if (!aim || isShown) {
				tell();
				wake();
			}
		},
		point: (at: TVec | null) => {
			pointer = at;

			if (!aim && repoint()) {
				ask();
				tell();
			}
		},
		/** The keyboard is on one of them. */
		pointAt: (id: string) => {
			if (!aim && pointedId !== id) {
				pointedId = id;
				ask();
				tell();
			}
		},
		besideOf,
		goBeside,
		wheel,
		press,
		back,
		travel,
		differIn,
		drag,
		/** A drag is let go of. */
		letGo: (isQuick: boolean) => {
			if (aim?.kind === "six") {
				goTo(goal > (isQuick ? 0.06 : LEAST_DRAGGED) ? 1 : 0, SPEED.settle);
			}
		},
		/** Two fingers moved: from how they were to how they are. */
		pinch: (before: Map<number, TVec>, after: Map<number, TVec>) => {
			const { span, middle } = spanOf(after);
			const by = span / spanOf(before).span;
			pointer = middle;
			zoom(by, SPEED.hand);

			// Which way they last went, once it's more than a finger's tremble.
			return Math.abs(by - 1) < 0.002 ? undefined : by > 1;
		},
		pinched: (wasIn: boolean) => {
			pointer = null;

			if (aim) {
				goTo(goal > (wasIn ? LEAST_DRAGGED : 1 - LEAST_DRAGGED) ? 1 : 0, SPEED.settle);
			}
		},
		close: () => {
			clearTimeout(settling);
			clearTimeout(resting);
			cancelAnimationFrame(frame);
		},
	};
};

export type TExploreView = ReturnType<typeof openExploreView>;

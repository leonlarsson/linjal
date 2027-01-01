import type { gazeOfTilt } from "#/doc/gradients/gradientGaze";

interface IWhatHandsDo {
	/** Whether it's looked at from where the cursor is, or by how a phone is tilted. */
	looks: boolean;
	/** How far the cursor stirs it, in the picture's own units; 0 for not at all. */
	reach: number;
	/** Whether the cursor stirs it only while it's pressed. */
	needsPress: boolean;
	/** What scrolling over it makes larger or smaller. */
	scrolls: "picture" | "stir" | null;
}

/**
 * What the visitor of a page does to the gradient on it: where they look at it from, and how they stir it.
 * It names nothing outside itself: a gradient saved as a web page holds this function as it is.
 */
export const visitorHands = (
	canvas: HTMLCanvasElement,
	{ looks, reach, needsPress, scrolls }: IWhatHandsDo,
	tiltedTo: typeof gazeOfTilt,
	signal: AbortSignal,
) => {
	const between = (from: number, to: number, by: number) => from + (to - from) * by;
	let wanted = [0, 0];
	/** How a phone was held first, which is straight on. */
	let level: number[] | null = null;
	const within = (value: number) => Math.min(Math.max(value, -1), 1);

	if (looks) {
		const lookFrom = ({ clientX, clientY }: PointerEvent) => {
			const { left, top, width, height } = canvas.getBoundingClientRect();
			wanted = [
				within(((clientX - left) / width) * 2 - 1),
				within(1 - ((clientY - top) / height) * 2),
			];
		};
		const lookStraight = () => {
			wanted = [0, 0];
		};
		const tilt = ({ beta, gamma }: DeviceOrientationEvent) => {
			if (beta !== null && gamma !== null) {
				level ??= [gamma, beta];
				const [across, along] = level;
				// Slowly "straight on" becomes how it's held now.
				level = [between(across, gamma, 0.004), between(along, beta, 0.004)];
				wanted = tiltedTo(gamma - across, beta - along, screen.orientation?.angle ?? 0);
			}
		};
		// An iPhone gives its tilt only once it's asked for after a press.
		const askForTilt = () => {
			const asked = window.DeviceOrientationEvent as
				| { requestPermission?: () => Promise<string> }
				| undefined;
			asked?.requestPermission?.().catch(() => {});
		};
		window.addEventListener("pointermove", lookFrom, { signal });
		document.documentElement.addEventListener("pointerleave", lookStraight, { signal });
		window.addEventListener("deviceorientation", tilt, { signal });
		window.addEventListener("click", askForTilt, { signal, once: true });
	}

	/** What the visitor's cursor did lately: from where to where, and when. */
	let stirs: { from: number[]; to: number[]; reach: number; born: number }[] = [];
	/** Where the cursor is, how far the picture has followed it, and where the step it's on began. */
	let hand: { at: number[]; followed: number[]; from: number[]; moved: number } | null = null;
	let before = 0;
	/** How many times as large the picture is as it was, and the stirs are. */
	const sized = { picture: 1, stir: 1 };
	/** How long most of a stir takes to settle, in ms, and how much of one is too little to see. */
	const settles = 1800;
	const least = 0.02;
	/** How much of what's left of the way to the cursor is followed in a ms. */
	const follows = 0.026;
	/** How long the cursor rests, in ms, before what it did last settles too. */
	const rests = 120;
	const placeOf = ({ clientX, clientY }: PointerEvent) => {
		const { left, top, width, height } = canvas.getBoundingClientRect();
		const unit = Math.sqrt(width * height) / 2.6;

		return [(clientX - left - width / 2) / unit, (top + height / 2 - clientY) / unit];
	};
	const stirBy = (event: PointerEvent) => {
		const at = placeOf(event);

		if (!hand) {
			const place = at.map((value) => value / sized.picture);
			hand = { at, followed: place, from: place, moved: 0 };
		}

		hand.at = at;
		hand.moved = performance.now();
	};
	/** How far a stir reaches: as far on the screen, however large the picture is. */
	const reachNow = () => (reach * sized.stir) / sized.picture;
	/** Keeps a step the hand has come to the end of. */
	const endStep = (from: number[], to: number[], born: number) => {
		if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 1e-5) {
			stirs = [...stirs.slice(-299), { from, to, reach: reachNow(), born }];
		}
	};
	/** Goes after the cursor, in short steps however far it went at once. */
	const follow = (now: number) => {
		const by = 1 - Math.exp(-Math.max(now - before, 0) * follows);
		before = now;

		if (!hand) {
			return;
		}

		const { from, moved } = hand;
		const at = hand.at.map((value) => value / sized.picture);
		const followed = hand.followed.map((value, i) => between(value, at[i], by));
		const [x, y] = [followed[0] - from[0], followed[1] - from[1]];
		const most = reachNow() * 0.3;
		const far = Math.hypot(x, y);
		const count = Math.floor(far / most);
		const along = (i: number) => [from[0] + (x * i * most) / far, from[1] + (y * i * most) / far];

		for (let i = 0; i < count; i++) {
			endStep(along(i), along(i + 1), now);
		}

		hand.followed = followed;
		hand.from = count > 0 ? along(count) : from;

		if (now - moved > rests) {
			endStep(hand.from, followed, now);
			hand.from = followed;
		}
	};

	if (reach > 0) {
		const letGo = () => {
			if (hand) {
				endStep(hand.from, hand.followed, performance.now());
			}

			hand = null;
		};

		if (needsPress) {
			const press = (event: PointerEvent) => {
				if (event.button === 0) {
					canvas.setPointerCapture(event.pointerId);
					canvas.style.cursor = "grabbing";
					stirBy(event);
				}
			};
			const stirHeld = (event: PointerEvent) => {
				if (canvas.hasPointerCapture(event.pointerId)) {
					stirBy(event);
				}
			};
			const release = () => {
				canvas.style.cursor = "grab";
				letGo();
			};
			canvas.style.cursor = "grab";
			canvas.addEventListener("pointerdown", press, { signal });
			canvas.addEventListener("pointermove", stirHeld, { signal });
			canvas.addEventListener("lostpointercapture", release, { signal });
			// Or a drag would select the words of the page around it.
			canvas.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
		} else {
			window.addEventListener("pointermove", stirBy, { signal });
			document.documentElement.addEventListener("pointerleave", letGo, { signal });
		}
	}

	/** How large the picture is to be, on its way there, and when that was. */
	let sizeWanted = 1;
	let sizedAt = 0;

	if (scrolls) {
		const sizeBy = (event: WheelEvent) => {
			event.preventDefault();
			// A wheel may count in lines or pages in place of pixels.
			const pixels = event.deltaY * [1, 16, 400][event.deltaMode];
			const times = Math.exp(-pixels * (event.ctrlKey ? 0.008 : 0.0016));
			const sizeIn = (size: number) => Math.min(Math.max(size * times, 0.4), 4);

			if (scrolls === "picture") {
				sizeWanted = sizeIn(sizeWanted);
			} else {
				sized.stir = sizeIn(sized.stir);
			}
		};
		canvas.addEventListener("wheel", sizeBy, { signal, passive: false });
	}

	return {
		/** Where it's to be looked at from, -1 to 1 across and up. */
		gaze: () => wanted,
		/** How many times as large as it was the picture is by now. */
		sizeAt: (now: number) => {
			const next = between(sized.picture, sizeWanted, 1 - Math.exp((sizedAt - now) / 90));
			const size = Math.abs(next / sizeWanted - 1) < 0.0005 ? sizeWanted : next;
			sizedAt = now;

			// What's under a cursor at rest changes with the size, which is no stir.
			if (hand && size !== sized.picture) {
				endStep(hand.from, hand.followed, now);
				const place = hand.at.map((value) => value / size);
				hand = { ...hand, followed: place, from: place };
			}

			sized.picture = size;

			return size;
		},
		isStirring: () => stirs.length > 0 || (hand !== null && hand.from !== hand.followed),
		/** What the cursor did lately, as much of it as is left, as `bendSteps()` has it. */
		stirs: (now: number) => {
			follow(now);
			stirs = stirs.filter(({ born }) => Math.exp((born - now) / settles) > least);
			const step = hand && { from: hand.from, to: hand.followed, reach: reachNow(), born: now };
			const isBegun = step?.from.some((value, i) => value !== step.to[i]);

			return [...stirs, ...(step && isBegun ? [step] : [])].flatMap(
				({ from, to, reach: far, born }) => {
					const share = Math.min(Math.exp((born - now) / settles), 1);
					const ends = to.map((value, i) => from[i] + (value - from[i]) * share);

					return [...from, ...ends, far, 0, 0, 1];
				},
			);
		},
	};
};

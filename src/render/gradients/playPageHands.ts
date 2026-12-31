import type { gazeOfTilt } from "#/doc/gradients/gradientGaze";

interface IWhatHandsDo {
	/** Whether it's looked at from where the cursor is, or by how a phone is tilted. */
	looks: boolean;
	/** How far the cursor stirs it, in the picture's own units; 0 for not at all. */
	reach: number;
}

/**
 * What the visitor of a page does to the gradient on it: where they look at it from, and how they stir it.
 * It names nothing outside itself: a gradient saved as a web page holds this function as it is.
 */
export const visitorHands = (
	canvas: HTMLCanvasElement,
	{ looks, reach }: IWhatHandsDo,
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
	let stirs: { from: number[]; to: number[]; born: number }[] = [];
	let cursor: number[] | null = null;
	/** How long most of a stir takes to settle, in ms, and how much of one is too little to see. */
	const settles = 1800;
	const least = 0.02;
	const stirBy = ({ clientX, clientY, timeStamp }: PointerEvent) => {
		const { left, top, width, height } = canvas.getBoundingClientRect();
		const unit = Math.sqrt(width * height) / 2.6;
		const place = [(clientX - left - width / 2) / unit, (top + height / 2 - clientY) / unit];
		const from = cursor ?? place;
		const [x, y] = [place[0] - from[0], place[1] - from[1]];
		const count = Math.floor(Math.hypot(x, y) / (reach * 0.3));
		cursor ??= place;

		// In short steps, however far it went at once; what's left over is the start of the next.
		if (count > 0) {
			const at = (i: number) => [from[0] + (x * i) / count, from[1] + (y * i) / count];

			for (let i = 0; i < count; i++) {
				stirs.push({ from: at(i), to: at(i + 1), born: timeStamp });
			}

			cursor = place;
			stirs = stirs.slice(-300);
		}
	};

	if (reach > 0) {
		const letGo = () => {
			cursor = null;
		};
		window.addEventListener("pointermove", stirBy, { signal });
		document.documentElement.addEventListener("pointerleave", letGo, { signal });
	}

	return {
		/** Where it's to be looked at from, -1 to 1 across and up. */
		gaze: () => wanted,
		isStirring: () => stirs.length > 0,
		/** What the cursor did lately, as much of it as is left, as `bendSteps()` has it. */
		stirs: (now: number) => {
			stirs = stirs.filter(({ born }) => Math.exp((born - now) / settles) > least);

			return stirs.flatMap(({ from, to, born }) => {
				const share = Math.min(Math.exp((born - now) / settles), 1);
				const ends = to.map((value, i) => from[i] + (value - from[i]) * share);

				return [...from, ...ends, reach, 0, 0, 1];
			});
		},
	};
};

import { createRoomEar, newFrom, paceIn, TAIL } from "#/doc/gradients/gradientRoom";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import {
	type IFollowed,
	type IHeard,
	type ISoundNow,
	movedBy,
	ROOM_WAVE,
} from "#/doc/gradients/gradientSound";
import { clamp, smooth } from "#/lib/math";

/** How many of the last samples are looked at, so that a frame which takes long misses none: a sixth of a second. */
const LAST_SAMPLES = 8192;
/** How long the picture takes to go over to the room and back, in seconds. */
const COMES_IN = 0.7;

/** How long a beat has only just begun, in seconds: it's hardest some way into that. */
const BEGINS = 0.09;

/** Why a room can't be listened to. */
export type TNotHeard = "refused" | "no microphone" | "in use";

export const canListen = () => typeof navigator.mediaDevices?.getUserMedia === "function";

const whyNot = (error: unknown): TNotHeard => {
	const name = error instanceof DOMException ? error.name : "";

	if (name === "NotAllowedError" || name === "SecurityError") {
		return "refused";
	}

	return name === "NotFoundError" || name === "OverconstrainedError" ? "no microphone" : "in use";
};

/** Turns the microphone on. What it hears is only ever looked at, a few samples at a time. */
const openMicrophone = async (onLost: () => void) => {
	const stream = await navigator.mediaDevices.getUserMedia({
		// Those are made for calls: they take music for noise, and turn a loud room down.
		audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
	});
	const stop = () => {
		for (const track of stream.getTracks()) {
			track.onended = null;
			track.stop();
		}
	};

	try {
		const context = new AudioContext({ latencyHint: "interactive" });
		const listener = new AnalyserNode(context, { fftSize: LAST_SAMPLES });
		context.createMediaStreamSource(stream).connect(listener);
		void context.resume();
		// A phone may hold it up, for a call say.
		context.onstatechange = () => {
			if (context.state !== "closed") {
				context.resume().catch(() => {});
			}
		};

		for (const track of stream.getTracks()) {
			track.onended = onLost;
		}

		const ear = createRoomEar(context.sampleRate);
		const samples = new Float32Array(LAST_SAMPLES);
		const tail = new Float32Array(TAIL);
		let heardAt = context.currentTime;

		return {
			ear,
			listen: (seconds: number) => {
				const { currentTime } = context;

				if (currentTime === heardAt) {
					return;
				}

				listener.getFloatTimeDomainData(samples);
				const count = Math.round((currentTime - heardAt) * context.sampleRate);
				ear.hear(samples.subarray(newFrom(samples, tail, count)), seconds);
				tail.set(samples.subarray(-TAIL));
				heardAt = currentTime;
			},
			close: () => {
				stop();
				void context.close();
			},
		};
	} catch (error) {
		stop();
		throw error;
	}
};

const SILENCE: ISoundNow = { low: 0, mid: 0, high: 0, beats: [] };

/** A room a gradient moves to: its microphone while that's on, and how the picture goes over to it and back. */
export const createRoom = (onLost: () => void) => {
	let microphone: Awaited<ReturnType<typeof openMicrophone>> | null = null;
	/** What was heard last, which dies away once the microphone is off. */
	let ear: ReturnType<typeof createRoomEar> | null = null;
	/** How often it was turned on or off: one that takes long to come on mustn't once it's off again. */
	let turns = 0;
	let there = 0;
	let speed = 1;
	let last = 0;

	const stop = () => {
		turns++;
		microphone?.close();
		microphone = null;
	};
	const nowOf = (seconds: number, beats: IFollowed["beats"]) => {
		microphone?.listen(seconds);

		return ear?.now(seconds, beats) ?? SILENCE;
	};

	return {
		/** Turns the microphone on, or says why it can't; false when it was turned off meanwhile. */
		listen: async (): Promise<TNotHeard | boolean> => {
			stop();
			const turn = turns;

			try {
				const opened = await openMicrophone(() => {
					stop();
					onLost();
				});

				if (turn !== turns) {
					opened.close();

					return false;
				}

				microphone = opened;
				({ ear } = opened);

				return true;
			} catch (error) {
				return turn === turns && whyNot(error);
			}
		},
		stop,
		/** What's heard just now. */
		now: () => (microphone ? nowOf(performance.now() / 1000, "all") : SILENCE),
		/** A gradient as the room has it just now, asked for once for each frame. */
		hear: (gradient: TGradient, followed: IFollowed): IHeard => {
			const seconds = performance.now() / 1000;
			const passed = clamp(seconds - last, 0, 0.1);
			last = seconds;
			there = clamp(there + (microphone ? passed : -passed) / COMES_IN, 0, 1);

			if (there === 0) {
				speed = 1;

				return { gradient, swells: [], speed };
			}

			const strength = followed.strength * smooth(there);
			const now = nowOf(seconds, followed.beats);
			speed = paceIn(speed, now, strength, passed);

			return {
				...movedBy(gradient, now, { ...followed, strength }, ROOM_WAVE),
				speed,
				beat: Math.max(0, ...now.beats.map(({ age, force }) => (age < BEGINS ? force : 0))),
				isSettling: microphone === null,
			};
		},
	};
};

export type TRoom = ReturnType<typeof createRoom>;

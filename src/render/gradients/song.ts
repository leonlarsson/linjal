import { type ISound, soundOf } from "#/doc/gradients/gradientSound";

import type { ISoundWork } from "../workers/soundWorker";
import { openWorkerPool } from "../workers/workerPool";

/** A song a gradient moves to. It's read where it is and never leaves the browser. */
export interface ISong {
	name: string;
	/** The song itself, for playing it and for a film's sound. */
	audio: AudioBuffer;
	sound: ISound;
}

/** The longest song there's room for, in seconds. */
export const LONGEST_SONG = 15 * 60;

/** The samples a second it's read at, whatever headphones are on: a film's sound is as fine. */
const SAMPLE_RATE = 48_000;

/** A song takes a second or more to hear through, which the page doesn't wait for. */
const sounds = openWorkerPool<ISoundWork, ISoundWork, ISound>({
	start: () =>
		new Worker(new URL("../workers/soundWorker.ts", import.meta.url), { type: "module" }),
	workOf: (work) => work,
	makeHere: async ({ samples, sampleRate }) => soundOf(samples, sampleRate),
	workers: 1,
	restMs: 5_000,
});

/** How long a song says it is, in seconds, or 0 where it doesn't: opening a long one could take all the memory. */
const lengthOf = (file: File) =>
	new Promise<number>((done) => {
		const element = new Audio();
		const address = URL.createObjectURL(file);
		const tell = () => {
			URL.revokeObjectURL(address);
			done(Number.isFinite(element.duration) ? element.duration : 0);
		};
		element.preload = "metadata";
		element.onloadedmetadata = tell;
		element.onerror = tell;
		element.src = address;
	});

/** Why a file isn't opened as a song. */
export type TNoSong = "no sound" | "too long";

/** All channels of a song as one. */
const oneChannelOf = (audio: AudioBuffer) => {
	const samples = audio.getChannelData(0).slice();

	for (let channel = 1; channel < audio.numberOfChannels; channel++) {
		const more = audio.getChannelData(channel);

		for (let i = 0; i < samples.length; i++) {
			samples[i] += more[i];
		}
	}

	return samples;
};

/** Opens a file as a song, or says why not. */
export const openSong = async (file: File): Promise<ISong | TNoSong> => {
	if ((await lengthOf(file)) > LONGEST_SONG) {
		return "too long";
	}

	const context = new AudioContext({ sampleRate: SAMPLE_RATE });

	try {
		const audio = await context.decodeAudioData(await file.arrayBuffer());

		if (audio.duration > LONGEST_SONG) {
			return "too long";
		}

		return {
			name: file.name.replace(/\.[^.]+$/, ""),
			audio,
			sound: await sounds.ask({ samples: oneChannelOf(audio), sampleRate: audio.sampleRate }),
		};
	} catch {
		return "no sound";
	} finally {
		void context.close();
	}
};

/** Plays a song, and says how far it has come. */
export const createSongPlayer = ({ audio }: ISong, onEnd: () => void) => {
	const context = new AudioContext();
	let source: AudioBufferSourceNode | null = null;
	/** Where in the song it was last put, and when that was by the context's clock. */
	let from = 0;
	let since = 0;
	const secondsNow = () => {
		if (!source) {
			return from;
		}

		// What's heard is behind what's sent off to be heard.
		const late = context.outputLatency || context.baseLatency || 0;

		return Math.min(Math.max(from + context.currentTime - since - late, from), audio.duration);
	};
	const stop = () => {
		if (source) {
			from = secondsNow();
			source.onended = null;
			source.stop();
			source = null;
		}
	};
	const play = () => {
		stop();
		void context.resume();
		source = context.createBufferSource();
		source.buffer = audio;
		source.connect(context.destination);
		source.onended = () => {
			source = null;
			from = 0;
			onEnd();
		};
		since = context.currentTime;
		source.start(0, from);
	};

	return {
		play,
		stop,
		secondsNow,
		goTo: (seconds: number) => {
			const wasPlaying = source !== null;
			stop();
			from = Math.min(Math.max(seconds, 0), audio.duration - 0.05);

			if (wasPlaying) {
				play();
			}
		},
		close: () => {
			stop();
			void context.close();
		},
	};
};

export type TSongPlayer = ReturnType<typeof createSongPlayer>;

/** A part of a song, for a film that has only that. */
export const partOfSong = (audio: AudioBuffer, start: number, seconds: number) => {
	const [first, length] = [start, seconds].map((time) => Math.round(time * audio.sampleRate));
	const { numberOfChannels, sampleRate } = audio;
	const part = new AudioBuffer({
		length: Math.max(Math.min(length, audio.length - first), 1),
		numberOfChannels,
		sampleRate,
	});

	for (let channel = 0; channel < numberOfChannels; channel++) {
		part.copyToChannel(audio.getChannelData(channel).subarray(first, first + part.length), channel);
	}

	return part;
};

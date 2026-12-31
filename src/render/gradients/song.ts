import { type ISound, soundOf } from "#/doc/gradients/gradientSound";

/** A song a gradient moves to. It's read where it is and never leaves the browser. */
export interface ISong {
	name: string;
	/** The song itself, for playing it and for a film's sound. */
	audio: AudioBuffer;
	sound: ISound;
}

/** The longest song there's room for, in seconds. */
export const LONGEST_SONG = 15 * 60;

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

/** Opens a file as a song, or gives null for one there's no sound in. */
export const openSong = async (file: File): Promise<ISong | null> => {
	const context = new AudioContext();

	try {
		const audio = await context.decodeAudioData(await file.arrayBuffer());

		return {
			name: file.name.replace(/\.[^.]+$/, ""),
			audio,
			sound: soundOf(oneChannelOf(audio), audio.sampleRate),
		};
	} catch {
		return null;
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

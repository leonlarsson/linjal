import type { EncodedPacket } from "mediabunny";

import { type TDoc } from "#/doc/schema";

import { breathe } from "./breathe";
import { type IFrameMaker } from "./exportFrames";
import { lastingFramesOf } from "./exportLoops";
import {
	canExportVideo,
	defaultFrameRateOf,
	type IExportOptions,
	VIDEO_QUALITIES,
} from "./formats";
import { frameCountOf, type ISpan, secondsOf, timeOfFrame } from "./spans";

interface IPacket {
	packet: EncodedPacket;
	meta: EncodedVideoChunkMetadata | undefined;
}

/**
 * The loop as a film.
 * The browser's own encoder makes it: MP4 where it can (it plays anywhere), WebM where it can't.
 */
export const exportVideo = async (
	doc: TDoc,
	span: ISpan,
	{
		scale,
		onProgress,
		framesPerSecond,
		loops = 1,
		quality = "veryHigh",
		sound,
		signal,
	}: IExportOptions,
	frames: IFrameMaker,
) => {
	if (!canExportVideo()) {
		throw new Error("no video encoder");
	}

	const {
		AudioBufferSource,
		BufferTarget,
		CanvasSource,
		EncodedVideoPacketSource,
		getFirstEncodableAudioCodec,
		getFirstEncodableVideoCodec,
		Mp4OutputFormat,
		Output,
		Quality,
		WebMOutputFormat,
	} = await import("mediabunny");
	const { level } = VIDEO_QUALITIES.find((each) => each.id === quality) ?? VIDEO_QUALITIES[0];
	const kept = new Quality(level);
	const rate = framesPerSecond ?? defaultFrameRateOf("video", doc);
	const count = frameCountOf(doc, rate, span);
	// Encoders want even sizes.
	const width = Math.max(Math.round((doc.width * scale) / 2) * 2, 2);
	const height = Math.max(Math.round((doc.height * scale) / 2) * 2, 2);
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");

	if (!ctx) {
		throw new Error("no canvas");
	}

	const choices = [
		{ format: new Mp4OutputFormat(), codecs: ["avc"] as const, voices: ["aac", "opus"] as const },
		{
			format: new WebMOutputFormat(),
			codecs: ["vp9", "vp8", "av1"] as const,
			voices: ["opus"] as const,
		},
	];

	for (const { format, codecs, voices } of choices) {
		const codec = await getFirstEncodableVideoCodec([...codecs], {
			width,
			height,
			quality: kept,
			frameRate: rate,
		});

		const voice =
			sound &&
			(await getFirstEncodableAudioCodec([...voices], {
				numberOfChannels: sound.numberOfChannels,
				sampleRate: sound.sampleRate,
				quality: kept,
			}));

		if (!codec || (sound && !voice)) {
			continue;
		}

		const target = new BufferTarget();
		const output = new Output({ format, target });
		// Each frame as it's encoded, to be put in again for every loop after the first.
		const packets: IPacket[] = [];
		const source = new CanvasSource(canvas, {
			codec,
			quality: kept,
			onEncodedPacket: (packet, meta) => {
				if (loops > 1) {
					packets.push({ packet, meta });
				}
			},
		});
		output.addVideoTrack(source, { frameRate: rate });
		const heard = voice && new AudioBufferSource({ codec: voice, quality: kept });

		if (heard) {
			output.addAudioTrack(heard);
		}

		await output.start();
		// Beside the frames, since a film has both side by side.
		const hearing = heard && sound && heard.add(sound).then(() => heard.close());
		const frameLength = secondsOf(span) / lastingFramesOf(count, span.playback);

		try {
			await frames.each(
				"picture",
				count,
				(frame) => ({ time: timeOfFrame(span, frame, count), scale }),
				async (picture, frame) => {
					// Film has no see-through: the background's colour is under everything.
					ctx.fillStyle = doc.background.color.slice(0, 7);
					ctx.fillRect(0, 0, width, height);
					ctx.drawImage(picture, 0, 0, width, height);
					await source.add(frame * frameLength, frameLength);
					onProgress?.((frame + 1) / count);
				},
			);
		} catch (error) {
			await output.cancel();
			throw error;
		}

		await hearing;
		await output.finalize();
		const whole = loops > 1 ? new BufferTarget() : target;

		if (loops > 1) {
			// The loop starts on a frame that needs none before it, as every film does, so it can follow itself.
			// The frames are only given later times, not drawn or encoded again.
			const longer = new Output({ format, target: whole });
			const repeated = new EncodedVideoPacketSource(codec);
			longer.addVideoTrack(repeated, { frameRate: rate });
			await longer.start();

			for (let loop = 0; loop < loops; loop++) {
				for (const { packet, meta } of packets) {
					const timestamp = packet.timestamp + (loop * count) / rate;
					await repeated.add(packet.clone({ timestamp }), loop === 0 ? meta : undefined);
				}

				await breathe(signal);
			}

			await longer.finalize();
		}

		if (!whole.buffer) {
			throw new Error("no video");
		}

		return new Blob([whole.buffer], { type: format.mimeType.split(";")[0] });
	}

	throw new Error("no video codec");
};

export const LOOKING_SHARE = 0.75;

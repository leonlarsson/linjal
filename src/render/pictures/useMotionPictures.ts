import { useEffect, useState } from "react";

import { seenSmall } from "#/doc/finishes/finishLooks";
import { STILL, settingsAt } from "#/doc/patterns/motion/patternMotion";
import type { IPatternMotionPreset } from "#/doc/patterns/motion/presetTypes";
import { startingTune, withPreset } from "#/doc/patterns/motion/usingPresets";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { type ITilePicture, useTilePictures } from "./useTilePictures";

/** How far into its loop a motion's picture is: well away from the pattern at rest. */
const SHOWN_AT = 0.4;

/** How a motion is played on its tile: few pictures, since each is drawn first. */
const FRAMES = 20;
const FRAME_MS = 110;

const NOTHING_MOVES = "still";

/** A pattern as a motion alone has it, so far into the loop. */
const movedBy = (settings: TPatternSettings, preset: IPatternMotionPreset, share: number) => {
	const motion = withPreset(STILL, settings, preset, startingTune(preset, settings));

	return settingsAt(settings, motion, share * motion.duration);
};

/**
 * Each motion on the pattern in hand, small: a moment of it, and the one that's pointed at played,
 * as its pictures come. Another pattern has none until its own are drawn. `null` asks for the pattern at rest.
 */
export const useMotionPictures = (
	settings: TPatternSettings,
	size: { width: number; height: number },
	presets: IPatternMotionPreset[],
	played: IPatternMotionPreset | null,
): {
	of: (preset: IPatternMotionPreset | null) => ImageBitmap | undefined;
	plays: (preset: IPatternMotionPreset | null) => boolean;
} => {
	const seen = { ...settings, finishes: seenSmall(settings.finishes) };
	const of = `motion ${JSON.stringify({ ...settings, repeats: false })}`;
	const stills = useTilePictures(
		of,
		size,
		[
			{ id: NOTHING_MOVES, settings: seen },
			...presets.map((preset) => ({ id: preset.id, settings: movedBy(seen, preset, SHOWN_AT) })),
		],
		true,
	);
	// From the moment its picture is of, so it goes on from there.
	const frames = Array.from({ length: played ? FRAMES : 0 }, (_, index) => index).flatMap(
		(index): ITilePicture[] =>
			played
				? [
						{
							id: `${played.id} ${index}`,
							settings: movedBy(seen, played, (SHOWN_AT + index / FRAMES) % 1),
						},
					]
				: [],
	);
	const film = useTilePictures(of, size, frames, true);
	const playedId = played?.id;
	const [at, setAt] = useState(0);
	const isNextReady = film.has(`${playedId} ${(at + 1) % FRAMES}`);
	useEffect(() => setAt(0), [playedId, of]);
	useEffect(() => {
		if (!playedId || !isNextReady) {
			return;
		}

		const timer = window.setTimeout(() => setAt((at + 1) % FRAMES), FRAME_MS);

		return () => window.clearTimeout(timer);
	}, [playedId, at, isNextReady]);
	const isPlaying = film.has(`${playedId} ${at}`) && (at > 0 || isNextReady);

	return {
		of: (preset) =>
			(preset && preset.id === playedId && film.get(`${playedId} ${at}`)) ||
			stills.get(preset?.id ?? NOTHING_MOVES),
		plays: (preset) => isPlaying && preset?.id === playedId,
	};
};

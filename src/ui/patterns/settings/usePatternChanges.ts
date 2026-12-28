import { useRef } from "react";

import type { TFinish } from "#/doc/finishes/finishSchema";
import { shuffled, thrownFrom } from "#/doc/patterns/holds";
import { withDuration } from "#/doc/patterns/motion/keys";
import type { TPatternMotion } from "#/doc/patterns/motion/patternMotion";
import { motionAfterThrow, withMovingSkyKept } from "#/doc/patterns/motion/usingPresets";
import { withPlacesDealt } from "#/doc/patterns/opArt/opArtLook";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { changedUnderAll, startingSettingsOf } from "#/doc/patterns/settings/simple";
import type { IPatternExample } from "#/editor/examples/patternExamples";
import { holdNothing } from "#/editor/patterns/patternChoices";
import { thrownApart } from "#/editor/patterns/randomize";
import { newSeed } from "#/lib/newSeed";

import type { IPatternMoves } from "./MotionSettings";
import { useHeld } from "./PatternHolds";
import type { IPicturePlaces } from "./Placing";

interface IPatternChangesProps {
	settings: TPatternSettings;
	pictureSize: { width: number; height: number };
	moves?: IPatternMoves;
	places?: IPicturePlaces;
	onChange: (settings: TPatternSettings) => void;
}

/** Everything the panel does to a pattern: a field's change, a throw, a mood, an example, a look. */
export const usePatternChanges = ({
	settings,
	pictureSize,
	moves,
	places,
	onChange,
}: IPatternChangesProps) => {
	const held = useHeld();
	const base = moves?.base ?? settings;
	// Changes are counted from the last throw, or from settings that came from elsewhere.
	const since = useRef(settings);
	const sent = useRef(settings);

	if (settings !== sent.current) {
		// What's placed on the picture is a change like any made here.
		if (!places?.placingIn) {
			since.current = settings;
		}

		sent.current = settings;
	}

	const send = (next: TPatternSettings, motion?: TPatternMotion) => {
		sent.current = next;

		if (moves && motion) {
			moves.onChange(motion, next);
		} else {
			onChange(next);
		}
	};

	/** A pattern that moves takes new settings with its motion, never as keyframes at the playhead. */
	const sendWhole = (next: TPatternSettings, motionOf: (moves: IPatternMoves) => TPatternMotion) =>
		send(next, moves && moves.motion.tracks.length > 0 ? motionOf(moves) : undefined);

	// A throw or an example is a new picture, so placing things on the last one is done.
	const endPlacing = () => places?.onPlacingIn(null);

	/** With `keepsOwn`, one's own keyframes of settings the throw didn't change stay. */
	const throwSettings = (thrown: TPatternSettings, keepsOwn = false) => {
		endPlacing();
		const next = moves && keepsOwn ? withMovingSkyKept(moves.motion, moves.base, thrown) : thrown;
		since.current = next;
		sendWhole(next, ({ motion }) => motionAfterThrow(motion, base, next, keepsOwn));
	};

	return {
		change: (patch: Partial<TPatternSettings>) => send({ ...settings, ...patch }),
		// Where Op art's warps go is the seed's to say, as every other kind's own dealing is.
		changeSeed: (seed: number) => send(withPlacesDealt({ ...settings, seed })),
		randomize: () => throwSettings(thrownApart(base, pictureSize)),
		remix: () => throwSettings(thrownFrom(base, newSeed(), held, true, pictureSize), true),
		shuffle: () => {
			endPlacing();
			const next = shuffled(settings, settings.seed + 1, pictureSize);
			send(moves ? withMovingSkyKept(moves.motion, settings, next) : next);
		},
		reset: () => {
			holdNothing();
			throwSettings(startingSettingsOf(settings.kind));
		},
		/** New finishes: never keyframes of the last ones, and what moves by a preset still does. */
		pickLook: (finishes: TFinish[]) => {
			const next = { ...base, finishes };
			send(next, moves && motionAfterThrow(moves.motion, base, next, true));
		},
		/** A whole pattern with its motion, fitted to the loop where that's the document's. */
		pickExample: ({ settings: next, motion }: IPatternExample) => {
			if (!moves) {
				throwSettings(next);

				return;
			}

			endPlacing();
			moves.onChange(
				moves.loopLengthOff ? withDuration(motion, moves.motion.duration) : motion,
				next,
				true,
			);
		},
		/** A mood moves many settings by itself, so what it changed isn't counted as changed. */
		moveMood: (next: TPatternSettings, motion: TPatternMotion) => {
			const patch = Object.fromEntries(
				Object.entries(next).filter(([key, value]) => value !== base[key as keyof typeof base]),
			);
			since.current = { ...since.current, ...patch };
			sendWhole(next, () => motion);
		},
		/** What Simple leaves out that was changed, so it can say it's there. */
		hiddenChanges: changedUnderAll(settings, since.current),
	};
};

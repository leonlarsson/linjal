import { useHotkeys } from "@tanstack/react-hotkeys";
import { type RefObject, useEffect, useRef, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { announce } from "#/editor/asking/announce";
import { hotkeyWhen } from "#/editor/asking/typing";
import { gradientToLink } from "#/editor/gradients/gradientLink";
import { saveGradient, useSavedGradients } from "#/editor/gradients/savedGradients";
import { keepScreenOn } from "#/lib/keepScreenOn";
import { createRoamPlayer, type TRoamPlayer } from "#/render/gradients/roamPlayer";

import type { TRoomInHand } from "../song/useRoom";
import { useRoomSize } from "../useRoomSize";

import { RoamBar } from "./RoamBar";
import { type IRoamChoices, keepRoamChoices, readRoamChoices } from "./roamChoices";
import type { IRoamFrom, TRoamInHand } from "./useRoam";

import styles from "./Roam.module.css";

interface IRoamProps {
	/** What it's all in, which has the keyboard while nothing on the bar has. */
	content: RefObject<HTMLDivElement | null>;
	from: IRoamFrom;
	roam: TRoamInHand;
	room: TRoomInHand;
	onOpen: (gradient: TGradient) => void;
}

/** One gradient after another over the whole screen, and what there is to press while they go on. */
export const Roam = ({ content, from, roam, room, onOpen }: IRoamProps) => {
	const { isPlaying, onPlay, wake, leave } = roam;
	// What's said while the browser asks stays until that's answered.
	const isAwake = roam.isAwake || room.state === "asking";
	const sheet = useRef<HTMLDivElement>(null);
	const player = useRef<TRoamPlayer | null>(null);
	const [isDrawn, setIsDrawn] = useState(false);
	const [shown, setShown] = useState(from.gradient);
	const [choices, setChoices] = useState<IRoamChoices>(readRoamChoices);
	const size = useRoomSize(content, null);
	const link = gradientToLink(shown);
	const isSaved = useSavedGradients((s) => s.saved.some((one) => one.link === link));

	useEffect(() => {
		if (!sheet.current) {
			return;
		}

		// Made here, since one whose drawing was closed can't be drawn on again.
		const canvas = document.createElement("canvas");
		sheet.current.append(canvas);
		const made = createRoamPlayer(canvas, from.gradient, {
			...choices,
			swayed: from.swayed,
			onShown: setShown,
			onDrawn: () => setIsDrawn(true),
		});

		if (!made) {
			leave();

			return;
		}

		player.current = made;

		return () => {
			player.current = null;
			made.close();
			canvas.remove();
		};
	}, []);
	useEffect(() => {
		if (size) {
			player.current?.resize(size.width, size.height);
		}
	}, [size]);
	useEffect(() => player.current?.play(isPlaying), [isPlaying]);
	useEffect(() => player.current?.hear(room.hear), [room.hear]);
	useEffect(() => (isPlaying ? keepScreenOn() : undefined), [isPlaying]);
	useEffect(() => {
		// A button that's out of sight can't be pressed by mistake.
		if (!isAwake) {
			content.current?.focus();
		}
	}, [isAwake]);

	const choose = (next: IRoamChoices) => {
		player.current?.setSeconds(next.seconds);

		if (next.staysNear !== choices.staysNear) {
			player.current?.stayNear(next.staysNear);
		}

		setChoices(next);
		keepRoamChoices(next);
	};
	const togglePlaying = () => onPlay(!isPlaying);
	const goOn = () => player.current?.goOnNow();
	const save = () => {
		if (saveGradient(shown)) {
			announce("Gradient saved");
		}
	};
	const open = () => onOpen(shown);
	/** A key that a button or a choice with the keyboard has a use for itself is theirs. */
	const keyOf = (run: () => void) =>
		hotkeyWhen(
			(target) => !(target instanceof Element && target.closest("button, input, [role=switch]")),
			() => {
				wake();
				run();
			},
		);
	useHotkeys(
		(
			[
				["Space", "Play or pause", togglePlaying],
				["ArrowRight", "Next", goOn],
				["Enter", "Open in editor", open],
			] as const
		).map(([hotkey, name, run]) => {
			const { callback, options } = keyOf(run);

			return { hotkey, callback, options: { ...options, meta: { name } } };
		}),
		{ target: content, conflictBehavior: "allow" },
	);
	useHotkeys(
		[
			{
				hotkey: "Mod+S",
				callback: () => {
					wake();
					save();
				},
				options: { meta: { name: "Save this one" } },
			},
		],
		{ target: content, conflictBehavior: "allow" },
	);

	return (
		<div
			ref={content}
			className={styles.room}
			data-asleep={!isAwake || undefined}
			tabIndex={-1}
			role="application"
			aria-label="Gradient"
		>
			<div ref={sheet} className={styles.sheet} data-shown={isDrawn || undefined} />

			<RoamBar
				isAwake={isAwake}
				onKey={wake}
				onPressed={() => {
					// What was pressed by hand has no use for the keys.
					requestAnimationFrame(
						() => !document.activeElement?.matches(":focus-visible") && content.current?.focus(),
					);
				}}
				isPlaying={isPlaying}
				isSaved={isSaved}
				choices={choices}
				shown={shown}
				room={room}
				onChoices={choose}
				onPlay={togglePlaying}
				onNext={goOn}
				onSave={save}
				onOpen={open}
				onClose={leave}
			/>
		</div>
	);
};

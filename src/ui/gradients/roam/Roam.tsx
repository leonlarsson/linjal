import { useHotkeys } from "@tanstack/react-hotkeys";
import { type RefObject, useEffect, useRef, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { announce } from "#/editor/asking/announce";
import { hotkeyWhen } from "#/editor/asking/typing";
import { gradientToLink } from "#/editor/gradients/gradientLink";
import { saveGradient, useSavedGradients } from "#/editor/gradients/savedGradients";
import { keepScreenOn } from "#/lib/keepScreenOn";
import { createRoamPlayer, type TRoamPlayer } from "#/render/gradients/roamPlayer";

import { useRoomSize } from "../useRoomSize";

import { RoamBar } from "./RoamBar";
import { type IRoamChoices, keepRoamChoices, readRoamChoices } from "./roamChoices";

import styles from "./Roam.module.css";

export interface IRoamFrom {
	gradient: TGradient;
	/** How far round its sway it's seen, 0 to 1. */
	swayed?: number;
}

interface IRoamProps {
	/** What it's all in, which has the keyboard while nothing on the bar has. */
	room: RefObject<HTMLDivElement | null>;
	from: IRoamFrom;
	isAwake: boolean;
	/** A key did something there is to see on the bar. */
	onWake: () => void;
	onOpen: (gradient: TGradient) => void;
	onClose: () => void;
}

/** One gradient after another over the whole screen, and what there is to press while they go on. */
export const Roam = ({ room, from, isAwake, onWake, onOpen, onClose }: IRoamProps) => {
	const sheet = useRef<HTMLDivElement>(null);
	const player = useRef<TRoamPlayer | null>(null);
	const [isPlaying, setIsPlaying] = useState(true);
	const [isDrawn, setIsDrawn] = useState(false);
	const [shown, setShown] = useState(from.gradient);
	const [choices, setChoices] = useState<IRoamChoices>(readRoamChoices);
	const size = useRoomSize(room, null);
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
			onClose();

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
	useEffect(() => (isPlaying ? keepScreenOn() : undefined), [isPlaying]);
	useEffect(() => {
		// A button that's out of sight can't be pressed by mistake.
		if (!isAwake) {
			room.current?.focus();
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
	const togglePlaying = () => setIsPlaying(!isPlaying);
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
				onWake();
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
		{ target: room, conflictBehavior: "allow" },
	);
	useHotkeys(
		[
			{
				hotkey: "Mod+S",
				callback: () => {
					onWake();
					save();
				},
				options: { meta: { name: "Save this one" } },
			},
		],
		{ target: room, conflictBehavior: "allow" },
	);

	return (
		<div
			ref={room}
			className={styles.room}
			data-asleep={!isAwake || undefined}
			tabIndex={-1}
			role="application"
			aria-label="Gradient"
		>
			<div ref={sheet} className={styles.sheet} data-shown={isDrawn || undefined} />

			<RoamBar
				isAwake={isAwake}
				onPressed={() => {
					// What was pressed by hand has no use for the keys.
					requestAnimationFrame(
						() => !document.activeElement?.matches(":focus-visible") && room.current?.focus(),
					);
				}}
				isPlaying={isPlaying}
				isSaved={isSaved}
				choices={choices}
				onChoices={choose}
				onPlay={togglePlaying}
				onNext={goOn}
				onSave={save}
				onOpen={open}
				onClose={onClose}
			/>
		</div>
	);
};

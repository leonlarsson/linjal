import { formatForDisplay } from "@tanstack/react-hotkeys";
import { useHydrated, useNavigate } from "@tanstack/react-router";
import { type HTMLAttributes, type ReactNode, useRef, useState } from "react";

import { rampStops } from "#/doc/gradients/gradientRamp";
import { MOST_BENDS, type TGradient } from "#/doc/gradients/gradientSchema";
import { gradientToLink } from "#/editor/gradients/gradientLink";
import type { ISeenNow, TLiveGradient } from "#/render/gradients/liveGradient";

import { Button, IconButton } from "../../kit";
import { CANNOT_DRAW } from "../cannotDraw";
import { GradientStage } from "../stage/GradientStage";
import { useRoomSize } from "../useRoomSize";

import styles from "./Hero.module.css";

interface IHeroProps {
	title: string;
	/** The address of a picture of it, there until it's drawn. */
	still?: string;
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
	canUndo: boolean;
	onUndo: () => void;
	/** The loop it goes on through while it's played, for one that's not by itself. */
	loopOf?: ((gradient: TGradient) => TGradient) | null;
	/** What comes in the editor's address for it, where it's not the whole of it. */
	addressOf?: (gradient: TGradient) => string | undefined;
	/** After Play. `disabledReason` says why nothing can be drawn, if that's so. */
	beside?: (seenNow: () => ISeenNow, disabledReason?: string) => ReactNode;
	/** Before Open in editor. */
	more?: (disabledReason?: string) => ReactNode;
	/** Over the picture. */
	children?: ReactNode;
	drop?: { isDropping: boolean; dropHandlers: HTMLAttributes<HTMLDivElement> };
}

/** One gradient as wide as the window, to pull right there, and what the page is about. */
export const Hero = ({
	title,
	still,
	gradient,
	onChange,
	canUndo,
	onUndo,
	loopOf = null,
	addressOf,
	beside,
	more,
	children,
	drop,
}: IHeroProps) => {
	const navigate = useNavigate();
	const isInBrowser = useHydrated();
	const room = useRef<HTMLDivElement>(null);
	const stage = useRef<HTMLDivElement>(null);
	const live = useRef<TLiveGradient | null>(null);
	const size = useRoomSize(room, null);
	const [isShown, setIsShown] = useState(false);
	const [isRefused, setIsRefused] = useState(false);
	const [isPlaying, setIsPlaying] = useState(false);
	const [hasPlayed, setHasPlayed] = useState(false);
	const goesOn = hasPlayed && loopOf !== null;
	const disabledReason = isRefused ? CANNOT_DRAW : undefined;
	const play = () => {
		setHasPlayed(true);
		setIsPlaying(!isPlaying);
	};
	const open = () => {
		const whole = goesOn ? loopOf(gradient) : gradient;
		void navigate({
			to: "/gradients/editor",
			hash:
				addressOf?.(whole) ??
				gradientToLink(size ? { ...whole, width: size.width * 2, height: size.height * 2 } : whole),
		});
	};

	return (
		<section className={styles.hero} aria-labelledby="hero">
			<div
				ref={room}
				className={styles.room}
				data-shown={isShown || undefined}
				data-dropping={drop?.isDropping || undefined}
				{...drop?.dropHandlers}
			>
				{still && (
					<img
						className={styles.still}
						src={still}
						width={2000}
						height={1100}
						alt=""
						fetchPriority="high"
						draggable={false}
					/>
				)}

				{isInBrowser && size && size.height > 0 && !isRefused && (
					<div className={styles.live}>
						<GradientStage
							isBare
							gradient={gradient}
							// Always with room for one more: the first pulled gives way to the last.
							onChange={(next) => onChange({ ...next, bends: next.bends.slice(1 - MOST_BENDS) })}
							box={{ left: 0, top: 0, ...size }}
							room={stage}
							live={live}
							tool="stir"
							reach={0.4}
							onReach={() => {}}
							picked={null}
							onPick={() => {}}
							isPlaying={isPlaying}
							loopOf={goesOn ? loopOf : null}
							onShown={() => {
								setIsShown(true);
								// So that Play sets off at once.
								live.current?.prepareFor(loopOf?.(gradient) ?? gradient);
							}}
							onRefused={() => setIsRefused(true)}
						/>
					</div>
				)}

				{children}
			</div>

			<div
				className={styles.colors}
				style={{ background: `linear-gradient(to right, ${rampStops(gradient, 16).join()})` }}
			/>

			<div className={styles.words}>
				<h1 id="hero" className={styles.title}>
					{title}
				</h1>

				<div className={styles.actions}>
					<Button
						size="xl"
						variant="soft"
						icon={isPlaying ? "pause" : "play"}
						disabled={isRefused}
						disabledReason={disabledReason}
						onClick={play}
					>
						{isPlaying ? "Pause" : "Play"}
					</Button>

					{beside?.(() => live.current?.seenNow() ?? { time: 0, heard: null }, disabledReason)}

					<IconButton
						icon="undo"
						label="Undo"
						shortcut={formatForDisplay("Mod+Z")}
						size="xl"
						disabled={!canUndo}
						onClick={onUndo}
					/>

					{more?.(disabledReason)}

					<Button size="xl" variant="solid" icon="sliders" onClick={open}>
						Open in editor
					</Button>
				</div>
			</div>
		</section>
	);
};

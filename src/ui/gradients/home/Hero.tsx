import { formatForDisplay } from "@tanstack/react-hotkeys";
import { useHydrated, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";

import { rampStops } from "#/doc/gradients/gradientRamp";
import { MOST_BENDS, type TGradient } from "#/doc/gradients/gradientSchema";
import { gradientToLink } from "#/editor/gradients/gradientLink";
import { anotherGradient } from "#/editor/gradients/gradientThrows";
import { heroOf, loopOfHeroes } from "#/editor/gradients/heroGradients";
import type { TLiveGradient } from "#/render/gradients/liveGradient";

import { Button, IconButton } from "../../kit";
import { FromPicture } from "../FromPicture";
import { heroPictureOf } from "../readyPicture";
import { GradientStage } from "../stage/GradientStage";
import { takePicture, usePictureDrop } from "../usePictureDrop";
import { useRoomSize } from "../useRoomSize";

import styles from "./Hero.module.css";

interface IHeroProps {
	/** The one the server sent a picture of. */
	sent: string;
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
	canUndo: boolean;
	onUndo: () => void;
}

/** One gradient as wide as the window, to pull right there, and what the page is. */
export const Hero = ({ sent, gradient, onChange, canUndo, onUndo }: IHeroProps) => {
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
	const { shape, seed } = heroOf(sent).gradient;
	// Another one that was thrown since, or made from a picture, plays by itself.
	const goesOn = hasPlayed && gradient.shape === shape && gradient.seed === seed;
	const loopOf = (one: TGradient) => loopOfHeroes(one, sent);
	const play = () => {
		setHasPlayed(true);
		setIsPlaying(!isPlaying);
	};
	const taken = (made: TGradient) => onChange({ ...made, others: [], place: 0 });
	const { isDropping, dropHandlers } = usePictureDrop(gradient, taken);
	const open = () => {
		const whole = goesOn ? loopOf(gradient) : gradient;
		void navigate({
			to: "/gradients/editor",
			hash: gradientToLink(
				size ? { ...whole, width: size.width * 2, height: size.height * 2 } : whole,
			),
		});
	};

	return (
		<section className={styles.hero} aria-labelledby="gradients">
			<div
				ref={room}
				className={styles.room}
				data-shown={isShown || undefined}
				data-dropping={isDropping || undefined}
				{...dropHandlers}
			>
				<img
					className={styles.still}
					src={heroPictureOf(sent)}
					width={2000}
					height={1100}
					alt=""
					fetchPriority="high"
					draggable={false}
				/>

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
								live.current?.prepareFor(loopOf(gradient));
							}}
							onRefused={() => setIsRefused(true)}
						/>
					</div>
				)}
			</div>

			<div
				className={styles.colors}
				style={{ background: `linear-gradient(to right, ${rampStops(gradient, 16).join()})` }}
			/>

			<div className={styles.words}>
				<h1 id="gradients" className={styles.title}>
					Gradients
				</h1>

				<div className={styles.actions}>
					<Button size="xl" variant="soft" icon={isPlaying ? "pause" : "play"} onClick={play}>
						{isPlaying ? "Pause" : "Play"}
					</Button>

					<Button
						size="xl"
						variant="soft"
						icon="wand"
						onClick={() => onChange(anotherGradient(gradient))}
					>
						Randomize
					</Button>

					<IconButton
						icon="undo"
						label="Undo"
						shortcut={formatForDisplay("Mod+Z")}
						size="xl"
						disabled={!canUndo}
						onClick={onUndo}
					/>

					<FromPicture
						size="xl"
						variant="soft"
						onPicture={(picture) => void takePicture(picture, gradient, taken)}
					/>

					<Button size="xl" variant="solid" icon="sliders" onClick={open}>
						Open in editor
					</Button>
				</div>
			</div>
		</section>
	);
};

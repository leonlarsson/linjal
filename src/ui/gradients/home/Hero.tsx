import { useHydrated, useNavigate } from "@tanstack/react-router";
import { useLayoutEffect, useRef, useState } from "react";

import { rampStops } from "#/doc/gradients/gradientRamp";
import { MOST_BENDS, type TGradient } from "#/doc/gradients/gradientSchema";
import { gradientToLink } from "#/editor/gradients/gradientLink";
import { anotherGradient } from "#/editor/gradients/gradientThrows";
import type { TLiveGradient } from "#/render/gradients/liveGradient";

import { Button } from "../../kit";
import { heroPictureOf } from "../readyPicture";
import { GradientStage } from "../stage/GradientStage";

import styles from "./Hero.module.css";

interface IHeroProps {
	/** The one the server sent a picture of. */
	sent: string;
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
}

/** One gradient as wide as the window, to pull right there, and what the page is. */
export const Hero = ({ sent, gradient, onChange }: IHeroProps) => {
	const navigate = useNavigate();
	const isInBrowser = useHydrated();
	const room = useRef<HTMLDivElement>(null);
	const stage = useRef<HTMLDivElement>(null);
	const live = useRef<TLiveGradient | null>(null);
	const [size, setSize] = useState<{ width: number; height: number } | null>(null);
	const [isShown, setIsShown] = useState(false);
	const [isRefused, setIsRefused] = useState(false);
	const [isPlaying, setIsPlaying] = useState(false);
	useLayoutEffect(() => {
		const { current } = room;

		if (!current) {
			return;
		}

		const measure = () => setSize({ width: current.clientWidth, height: current.clientHeight });
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(current);

		return () => observer.disconnect();
	}, []);
	const open = () =>
		void navigate({
			to: "/gradients/editor",
			hash: gradientToLink(
				size ? { ...gradient, width: size.width * 2, height: size.height * 2 } : gradient,
			),
		});

	return (
		<section className={styles.hero} aria-labelledby="gradients">
			<div ref={room} className={styles.room} data-shown={isShown || undefined}>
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
							tool="pull"
							reach={0.7}
							onReach={() => {}}
							picked={null}
							onPick={() => {}}
							isPlaying={isPlaying}
							onShown={() => setIsShown(true)}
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

				<p className={styles.about}>
					Take hold of it and pull. Twirl it, swell it, see it through glass, set it moving, and
					keep it as a picture, a film or a page.
				</p>

				<div className={styles.actions}>
					<Button
						size="xl"
						variant="soft"
						icon={isPlaying ? "pause" : "play"}
						onClick={() => setIsPlaying(!isPlaying)}
					>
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

					<Button size="xl" variant="solid" icon="sliders" onClick={open}>
						Open in editor
					</Button>
				</div>
			</div>
		</section>
	);
};

import { useEffect, useRef, useState } from "react";

import { useMediaQuery } from "../useMediaQuery";

import styles from "./LoopPicture.module.css";

interface ILoopPictureProps {
	/** Its still, which is the frame the loop begins on. */
	picture: string;
	/** Its loop, as a video; without one it stands still. */
	loop?: string;
	/** What's behind it until it's there. */
	ground: string;
	/**
	 * When it moves: always while it's on screen, or only while the button it's in is pointed at
	 * or has the keyboard (on a phone, while it's wholly on screen).
	 */
	plays?: "always" | "pointed";
	/** It's on screen from the first moment, so it's asked for at once. */
	isFirst?: boolean;
}

/**
 * A ready-made picture, and its loop over it once that plays: the still is there from the first
 * moment and costs nothing, the loop is asked for only when it's to be seen, and it stops when
 * it's scrolled away or the system asks for less motion.
 */
export const LoopPicture = ({
	picture,
	loop,
	ground,
	plays = "pointed",
	isFirst = false,
}: ILoopPictureProps) => {
	const box = useRef<HTMLSpanElement>(null);
	const video = useRef<HTMLVideoElement>(null);
	const isCalm = useMediaQuery("(prefers-reduced-motion: reduce)");
	const hasNoPointer = useMediaQuery("(hover: none)");
	const [isWanted, setWanted] = useState(false);
	const [isShowing, setShowing] = useState(false);
	useEffect(() => {
		const element = box.current;
		if (!element || !loop || isCalm) {
			setWanted(false);
			return;
		}
		if (plays === "always" || hasNoPointer) {
			let timer = 0;
			const watch = new IntersectionObserver(
				([entry]) => {
					window.clearTimeout(timer);
					if (entry.isIntersecting) {
						// After the page has shown and settled: a video isn't what anyone waits for.
						timer = window.setTimeout(() => setWanted(true), plays === "always" ? 250 : 500);
					} else {
						setWanted(false);
					}
				},
				{ threshold: plays === "always" ? 0.05 : 0.75 },
			);
			watch.observe(element);
			return () => {
				window.clearTimeout(timer);
				watch.disconnect();
			};
		}
		const owner = element.closest("button, a") ?? element;
		const start = () => setWanted(true);
		const stop = () => setWanted(false);
		const starts = ["pointerenter", "focus"] as const;
		const stops = ["pointerleave", "blur"] as const;
		for (const name of starts) {
			owner.addEventListener(name, start);
		}
		for (const name of stops) {
			owner.addEventListener(name, stop);
		}
		return () => {
			for (const name of starts) {
				owner.removeEventListener(name, start);
			}
			for (const name of stops) {
				owner.removeEventListener(name, stop);
			}
		};
	}, [loop, plays, isCalm, hasNoPointer]);
	useEffect(() => {
		if (!isWanted) {
			setShowing(false);
			return;
		}
		// In a tab behind others it waits.
		const playInSight = () => {
			if (document.hidden) {
				video.current?.pause();
			} else {
				void video.current?.play().catch(() => {});
			}
		};
		playInSight();
		document.addEventListener("visibilitychange", playInSight);
		return () => document.removeEventListener("visibilitychange", playInSight);
	}, [isWanted]);
	return (
		<span ref={box} className={styles.picture} style={{ background: ground }}>
			<img
				className={styles.still}
				src={picture}
				alt=""
				decoding="async"
				loading={isFirst ? "eager" : "lazy"}
				fetchPriority={isFirst ? "high" : "auto"}
				draggable={false}
			/>

			{isWanted && loop && (
				<video
					ref={video}
					className={styles.loop}
					data-showing={isShowing || undefined}
					src={loop}
					muted
					loop
					playsInline
					preload="auto"
					disablePictureInPicture
					aria-hidden="true"
					tabIndex={-1}
					onPlaying={() => setShowing(true)}
				/>
			)}
		</span>
	);
};

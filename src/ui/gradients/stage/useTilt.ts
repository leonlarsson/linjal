import { type RefObject, useEffect } from "react";

import { gazeOfTilt } from "#/doc/gradients/gradientGaze";
import { lerp } from "#/lib/math";
import type { TLiveGradient } from "#/render/gradients/liveGradient";

/** How much of the way to how a phone is held now "straight on" goes at each reading, some 60 a second. */
const SETTLES = 0.004;

/** An iPhone gives its tilt only once it's asked for after a press. */
type TAsked = { requestPermission?: () => Promise<string> };

/** Has a tilted phone look round a gradient with depth. */
export const useTilt = (live: RefObject<TLiveGradient | null>, isDeep: boolean) => {
	useEffect(() => {
		if (!isDeep || typeof DeviceOrientationEvent === "undefined") {
			return;
		}

		let level: { gamma: number; beta: number } | null = null;
		const onTilt = ({ gamma, beta }: DeviceOrientationEvent) => {
			if (gamma === null || beta === null) {
				return;
			}

			level = level
				? { gamma: lerp(level.gamma, gamma, SETTLES), beta: lerp(level.beta, beta, SETTLES) }
				: { gamma, beta };
			live.current?.lookFrom(
				gazeOfTilt(gamma - level.gamma, beta - level.beta, screen.orientation?.angle ?? 0),
			);
		};
		const ask = () => {
			void (DeviceOrientationEvent as TAsked).requestPermission?.().catch(() => {});
		};
		window.addEventListener("deviceorientation", onTilt);
		window.addEventListener("click", ask, { once: true });

		return () => {
			window.removeEventListener("deviceorientation", onTilt);
			window.removeEventListener("click", ask);
			live.current?.lookFrom([0, 0]);
		};
	}, [isDeep]);
};

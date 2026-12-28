import { type RefObject, useEffect, useRef } from "react";

import type { TVec } from "#/lib/math";

/** How long they stay once the pointer rests, in ms: then the pattern is looked at, alone. */
const SHOWN_MS = 2200;
/** How far a finger may slip and still tap, in px. */
const TAP_SLIP = 8;

interface IGripsAwake {
	grips: RefObject<HTMLDivElement | null>;
	/** Whether something's held, which keeps them on show. */
	isHolding: () => boolean;
	onNear: (at: TVec) => void;
	/** A finger tapped the picture, and no grip. */
	onTap: (at: TVec) => void;
}

/**
 * Shows the grips while the pointer moves anywhere over the picture's room, not only over a grip.
 * Written straight to the page, so a press that comes right after finds the grip it's on.
 */
export const useGripsAwake = ({ grips, isHolding, onNear, onTap }: IGripsAwake) => {
	const latest = useRef({ isHolding, onNear, onTap });
	latest.current = { isHolding, onNear, onTap };

	useEffect(() => {
		const all = grips.current;
		const around = all?.closest<HTMLElement>("[data-holds-canvas]");

		if (!all || !around) {
			return;
		}

		let resting: ReturnType<typeof setTimeout> | undefined;
		const sleep = () => {
			if (latest.current.isHolding() || all.querySelector(":hover")) {
				resting = setTimeout(sleep, SHOWN_MS);

				return;
			}

			all.removeAttribute("data-awake");
		};
		const wake = () => {
			clearTimeout(resting);
			resting = setTimeout(sleep, SHOWN_MS);
			all.setAttribute("data-awake", "");
		};
		const leave = ({ pointerType }: globalThis.PointerEvent) => {
			if (pointerType !== "touch" && !latest.current.isHolding()) {
				clearTimeout(resting);
				all.removeAttribute("data-awake");
			}
		};
		// Just switched on, they say so.
		wake();
		const placeIn = ({ clientX, clientY }: globalThis.PointerEvent): TVec => {
			const { left, top } = all.getBoundingClientRect();

			return [clientX - left, clientY - top];
		};
		const near = (event: globalThis.PointerEvent) => {
			latest.current.onNear(placeIn(event));
		};
		let tapped: TVec | null = null;
		const land = (event: globalThis.PointerEvent) => {
			near(event);
			const isOnGrip = all.contains(event.target as Element);
			tapped =
				event.pointerType === "touch" && event.isPrimary && !isOnGrip ? placeIn(event) : null;
		};
		const lift = (event: globalThis.PointerEvent) => {
			const at = placeIn(event);

			if (tapped && Math.hypot(at[0] - tapped[0], at[1] - tapped[1]) < TAP_SLIP) {
				latest.current.onTap(at);
			}

			tapped = null;
		};
		const miss = () => {
			tapped = null;
		};
		const onFocusIn = ({ target }: FocusEvent) => {
			if ((target as Element).matches(":focus-visible")) {
				all.setAttribute("data-keyed", "");
			}
		};
		const onFocusOut = () => all.removeAttribute("data-keyed");
		all.addEventListener("focusin", onFocusIn);
		all.addEventListener("focusout", onFocusOut);
		around.addEventListener("pointermove", wake);
		around.addEventListener("pointermove", near);
		around.addEventListener("pointerdown", wake);
		around.addEventListener("pointerdown", land);
		around.addEventListener("pointerup", lift);
		around.addEventListener("pointercancel", miss);
		around.addEventListener("pointerleave", leave);

		return () => {
			clearTimeout(resting);
			all.removeEventListener("focusin", onFocusIn);
			all.removeEventListener("focusout", onFocusOut);
			around.removeEventListener("pointermove", wake);
			around.removeEventListener("pointermove", near);
			around.removeEventListener("pointerdown", wake);
			around.removeEventListener("pointerdown", land);
			around.removeEventListener("pointerup", lift);
			around.removeEventListener("pointercancel", miss);
			around.removeEventListener("pointerleave", leave);
		};
	}, []);
};

import { useHotkeys } from "@tanstack/react-hotkeys";
import { type CSSProperties, type PointerEvent, useLayoutEffect, useRef } from "react";

import { shapeOf } from "#/editor/explore/explore";
import type { TVec } from "#/lib/math";
import type { TExploreStudio } from "#/render/pictures/exploreStudio";

import { useDialogInFront } from "../kit";
import { zoomOfWheel } from "../shell/wheel";

import { ExploreTile } from "./ExploreTile";
import type { IExploreShown, ITile, TExploreView } from "./exploreView";

import styles from "./ExploreStage.module.css";

const SPOTS = ["middle", "0", "1", "2", "3", "4", "5"];

/** How far a finger or the pointer goes before a press is a drag, in px. */
const DRAGGED = 6;
/** Let go of within this long, a drag is a flick, in ms. */
const FLICK = 260;
/** How much closer two fingers moved along a trackpad come, per px. */
const GLIDE = 0.006;

interface IExploreStageProps {
	view: TExploreView;
	shown: IExploreShown;
	studio: TExploreStudio;
	/** Another picture is there: they're the studio's, which doesn't say which. */
	version: number;
}

const WAY_NAMES = { Left: "on the left", Right: "on the right", Up: "above", Down: "below" };

/** The walls: every picture there is on them now, and what's done to them by hand. */
export const ExploreStage = ({ view, shown, studio, version }: IExploreStageProps) => {
	const stage = useRef<HTMLElement>(null);
	const { tiles, isResting, isFilled } = shown;
	/** How large a wall's pictures are is by its middle one's shape. */
	const shapeOn = (on: ITile["on"]) => {
		const middles = tiles.filter(({ spot }) => spot === "middle");
		const { step } = middles.find((tile) => tile.on === on) ?? middles[0];

		return shapeOf(step.picture);
	};
	const shapes = {
		here: shapeOn("here"),
		swapped: shapeOn("swapped"),
		next: shapeOn("swapped"),
	};

	useLayoutEffect(() => {
		const element = stage.current;

		if (!element) {
			return;
		}

		view.openIn(element);
		const observer = new ResizeObserver(() => view.resized());
		observer.observe(element);
		const onWheel = (event: WheelEvent) => {
			event.preventDefault();
			const { factor, by } = zoomOfWheel(event);
			const closer = factor ?? Math.exp(-by[1] * GLIDE);

			if (closer !== 1) {
				view.wheel(closer);
			}
		};
		element.addEventListener("wheel", onWheel, { passive: false });

		return () => {
			observer.disconnect();
			element.removeEventListener("wheel", onWheel);
			view.openIn(null);
		};
	}, [view]);

	// Which picture has the keyboard: one put elsewhere on the page keeps it, and when it's gone the
	// one in the middle has it.
	const focused = useRef<string | null>(null);
	useLayoutEffect(() => {
		view.place();
		const element = stage.current;

		if (element && focused.current && document.activeElement === document.body) {
			const find = (id: string) =>
				element.querySelector<HTMLElement>(`[data-tile="${CSS.escape(id)}"]`);
			(find(focused.current) ?? find(shown.trail.steps[shown.trail.at].id))?.focus({
				preventScroll: true,
			});
		}
	}, [view, shown, version]);

	const isMine = () => {
		const { activeElement } = document;

		return activeElement === document.body || !!stage.current?.contains(activeElement);
	};
	const pointBeside = (way: "left" | "right" | "up" | "down") => (event: KeyboardEvent) => {
		if (!isMine()) {
			return;
		}

		event.preventDefault();
		const on = document.activeElement?.closest<HTMLElement>("[data-tile]")?.dataset.tile;
		const to = view.besideOf(on ?? null, way);

		if (to) {
			stage.current?.querySelector<HTMLElement>(`[data-tile="${CSS.escape(to)}"]`)?.focus();
		}
	};
	const isAlone = useDialogInFront() === null;
	const options = (name: string) => ({
		enabled: isAlone,
		preventDefault: false,
		stopPropagation: false,
		meta: { name },
	});
	useHotkeys([
		{ hotkey: "ArrowLeft", callback: pointBeside("left"), options: options("Next pattern left") },
		{
			hotkey: "ArrowRight",
			callback: pointBeside("right"),
			options: options("Next pattern right"),
		},
		{ hotkey: "ArrowUp", callback: pointBeside("up"), options: options("Next pattern up") },
		{ hotkey: "ArrowDown", callback: pointBeside("down"), options: options("Next pattern down") },
		...(["Left", "Right", "Up", "Down"] as const).map((way) => ({
			hotkey: `Shift+Arrow${way}` as const,
			callback: (event: KeyboardEvent) => {
				if (isMine()) {
					event.preventDefault();
					view.goBeside(way.toLowerCase() as Lowercase<typeof way>);
				}
			},
			options: options(`Go to the pattern ${WAY_NAMES[way]}`),
		})),
		{
			hotkey: "Escape",
			callback: () => {
				if (isMine()) {
					view.back();
				}
			},
			options: options("Back out"),
		},
	]);

	/** Every finger down, where it is now, and what's being done with them. */
	const fingers = useRef(new Map<number, TVec>());
	const hand = useRef<{ from: TVec; at: number; doing: "press" | "drag" | "pinch"; isIn: boolean }>(
		null,
	);
	const placeOf = ({ clientX, clientY }: PointerEvent): TVec => {
		const box = stage.current?.getBoundingClientRect();

		return [clientX - (box?.left ?? 0), clientY - (box?.top ?? 0)];
	};
	const onDown = (event: PointerEvent) => {
		if (event.button !== 0) {
			return;
		}

		const at = placeOf(event);
		fingers.current.set(event.pointerId, at);
		hand.current = {
			from: at,
			at: event.timeStamp,
			doing: fingers.current.size > 1 ? "pinch" : "press",
			isIn: true,
		};
	};
	const onMove = (event: PointerEvent) => {
		const at = placeOf(event);
		const held = hand.current;

		if (!held || !fingers.current.has(event.pointerId)) {
			if (event.pointerType !== "touch") {
				view.point(at);
			}

			return;
		}

		const before = new Map(fingers.current);
		fingers.current.set(event.pointerId, at);

		if (held.doing === "pinch") {
			if (fingers.current.size === 2) {
				held.isIn = view.pinch(before, fingers.current) ?? held.isIn;
			}

			return;
		}

		const [dx, dy] = [at[0] - held.from[0], at[1] - held.from[1]];

		if (held.doing === "press" && Math.hypot(dx, dy) > DRAGGED) {
			held.doing = "drag";
		}

		if (held.doing === "drag") {
			stage.current?.setPointerCapture(event.pointerId);
			view.drag(dx, dy);
		}
	};
	const onUp = (event: PointerEvent) => {
		const held = hand.current;

		if (!fingers.current.delete(event.pointerId) || !held) {
			return;
		}

		if (held.doing === "drag") {
			view.letGo(event.timeStamp - held.at < FLICK);
		} else if (held.doing === "pinch" && fingers.current.size === 1) {
			view.pinched(held.isIn);
		}
	};

	return (
		<main
			ref={stage}
			className={styles.stage}
			data-explore-stage
			data-rests={isResting ? "" : undefined}
			onPointerDown={onDown}
			onPointerMove={onMove}
			onPointerUp={onUp}
			onPointerCancel={onUp}
			onPointerLeave={(event) => event.pointerType !== "touch" && view.point(null)}
			onClickCapture={(event) => {
				// The end of a drag or a pinch isn't a press on what's under it.
				if (hand.current && hand.current.doing !== "press" && event.detail > 0) {
					event.preventDefault();
					event.stopPropagation();
				}
			}}
			onFocus={(event) => {
				focused.current = (event.target as HTMLElement).dataset.tile ?? null;
			}}
			onBlur={(event) => {
				// Gone elsewhere, rather than taken off the page with what had it.
				if (event.relatedTarget || event.target.isConnected) {
					focused.current = null;
				}
			}}
		>
			{[...new Set(Object.values(shapes))].map((shape) => (
				<div
					key={shape}
					className={styles.wall}
					data-places={shape.toFixed(4)}
					style={{ "--shape": shape } as CSSProperties}
					aria-hidden
				>
					{SPOTS.map((spot) => (
						<span key={spot} className={styles.place} data-spot={spot} />
					))}
				</div>
			))}

			{tiles.map((tile) => (
				<ExploreTile
					key={tile.step.id}
					{...tile}
					shape={shapes[tile.on]}
					view={view}
					small={studio.pictureOf(tile.step, "small")}
					large={studio.pictureOf(tile.step, "large")}
					isResting={isResting}
					isFilled={isFilled}
				/>
			))}
		</main>
	);
};

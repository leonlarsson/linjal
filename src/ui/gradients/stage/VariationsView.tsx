import { useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { type CSSProperties, useEffect, useRef, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { isForPopover, unlessTyping } from "#/editor/asking/typing";
import { inPlaceOf } from "#/editor/gradients/loop";
import {
	type IVariation,
	variationsFar,
	variationsNear,
	variationsOfTwo,
} from "#/editor/gradients/variations";
import { singleKeysWork } from "#/editor/keeping/preferences";
import { prefersCalm } from "#/lib/calm";
import { newSeed } from "#/lib/newSeed";

import { Button, IconButton, Segmented, useDialogInFront } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import styles from "./VariationsView.module.css";

const FLIGHT_MS = 280;
/** Which place in the grid is the one in hand. */
const MIDDLE = 4;
const GAP = 6;
/** The room the bar takes under the grid, in px. */
const BAR = 66;

type TFrom = "near" | "far" | "both";

interface IVariationsViewProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
	/** How large the room for all of them is, in px. */
	room: { width: number; height: number };
	onClose: () => void;
	/** Whether a shelf is out, which Escape puts away first. */
	hasShelf: boolean;
}

/**
 * Choosing instead of setting: the gradient in hand in the middle, and eight others round it.
 * One that's picked is in hand, with eight of its own.
 * One can also be mixed with the one in the middle, for eight between the two.
 */
export const VariationsView = ({
	gradient,
	onChange,
	room,
	onClose,
	hasShelf,
}: IVariationsViewProps) => {
	const grid = useRef<HTMLFieldSetElement>(null);
	const flying = useRef<HTMLCanvasElement>(null);
	const flight = useRef({ hasLanded: true, isDrawn: true });
	const [seed, setSeed] = useState(newSeed);
	const [from, setFrom] = useState<TFrom>("near");
	const [mixed, setMixed] = useState<TGradient | null>(null);
	const [said, setSaid] = useState("");
	const [usesKeys] = useState(singleKeysWork);
	const hasDialog = useDialogInFront() !== null;
	const hasKeys = !hasDialog && usesKeys;
	const alone = { ...gradient, others: [], place: 0 };
	const others =
		from === "both" && mixed
			? variationsOfTwo(alone, mixed, seed)
			: from === "far"
				? variationsFar(alone, seed)
				: variationsNear(alone, seed);

	const shape = gradient.width / gradient.height;
	const wide = Math.max(
		Math.min((room.width - GAP * 4) / 3, ((room.height - BAR - GAP * 3) / 3) * shape),
		40,
	);
	const sharp = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio, 2);
	const size = { width: Math.round(wide * sharp), height: Math.round((wide / shape) * sharp) };

	const endFlight = () => {
		if (flight.current.hasLanded && flight.current.isDrawn) {
			flying.current?.style.removeProperty("visibility");
		}
	};
	/** Its picture goes to the middle, and stays over that until it's drawn there. */
	const flyFrom = (place: number) => {
		const { current: shown } = flying;
		const [tile, middle] = [place, MIDDLE].map((at) => grid.current?.children[at] as HTMLElement);
		const picture = tile?.querySelector("canvas");

		if (!shown || !picture || prefersCalm()) {
			return;
		}

		shown.width = picture.width;
		shown.height = picture.height;
		shown.getContext("2d")?.drawImage(picture, 0, 0);
		Object.assign(shown.style, {
			visibility: "visible",
			left: `${middle.offsetLeft}px`,
			top: `${middle.offsetTop}px`,
		});
		flight.current = { hasLanded: false, isDrawn: false };
		const [x, y] = [tile.offsetLeft - middle.offsetLeft, tile.offsetTop - middle.offsetTop];
		const moving = shown.animate([{ transform: `translate(${x}px, ${y}px)` }, {}], {
			duration: FLIGHT_MS,
			easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
		});
		moving.onfinish = () => {
			flight.current.hasLanded = true;
			endFlight();
		};
	};
	const take = ({ gradient: next, change }: IVariation, place: number) => {
		flyFrom(place);
		setSaid(`${change} is in hand`);
		setSeed(newSeed());
		setMixed(null);
		setFrom(from === "both" ? "near" : from);
		onChange(inPlaceOf(gradient, next));
	};
	const mix = ({ gradient: other, change }: IVariation) => {
		setSaid(`Eight between this one and ${change}`);
		setSeed(newSeed());
		setMixed(other);
		setFrom("both");
	};
	const more = () => {
		setSaid("Eight more");
		setSeed(newSeed());
	};
	const keyOf = <TKey extends string>(hotkey: TKey, name: string, run: () => void) => {
		const { callback, options } = unlessTyping(run);

		return { hotkey, callback, options: { ...options, meta: { name } } };
	};
	useHotkeys(
		[
			keyOf("M" as const, "Eight more", more),
			...others.map((one, i) =>
				keyOf(String(i + 1) as "1", `Take variation ${i + 1}`, () => take(one, placeOf(i))),
			),
		],
		{ enabled: hasKeys },
	);
	useHotkey("Escape", (event) => !isForPopover(event) && onClose(), {
		enabled: !hasDialog && !hasShelf,
		conflictBehavior: "allow",
		meta: { name: "Back to the picture" },
	});
	useEffect(() => grid.current?.focus({ preventScroll: true }), []);

	const middle = (
		<div key="middle" className={styles.tile} data-middle="">
			<SmallGradient
				gradient={alone}
				{...size}
				onDrawn={() => {
					flight.current.isDrawn = true;
					endFlight();
				}}
			/>
		</div>
	);
	const tiles = others.map((one, i) => (
		<div
			// biome-ignore lint/suspicious/noArrayIndexKey: its place is all that's its own.
			key={i}
			className={styles.tile}
		>
			<button
				type="button"
				className={styles.pick}
				aria-label={`Variation ${i + 1}, ${one.change.toLowerCase()}`}
				onClick={() => take(one, placeOf(i))}
			>
				<SmallGradient gradient={one.gradient} {...size} />
			</button>

			<span className={styles.mix}>
				<IconButton icon="merge" label="Mix with the one in the middle" onClick={() => mix(one)} />
			</span>
		</div>
	));

	return (
		<div className={styles.view}>
			<fieldset
				ref={grid}
				className={styles.grid}
				style={{ "--wide": `${wide}px`, "--shape": shape, "--gap": `${GAP}px` } as CSSProperties}
				tabIndex={-1}
				aria-label="Variations"
			>
				{[...tiles.slice(0, MIDDLE), middle, ...tiles.slice(MIDDLE)]}

				<canvas ref={flying} className={styles.flying} />
			</fieldset>

			<div className={styles.bar} role="toolbar" aria-label="Variations">
				<Segmented
					label="How far off"
					size="bar"
					value={from}
					options={[
						{ value: "near", label: "Close" },
						{ value: "far", label: "Far" },
						{
							value: "both",
							label: "Mix",
							disabled: !mixed,
							disabledReason: "Press Mix on one of the eight first",
						},
					]}
					onChange={setFrom}
				/>

				<Button variant="ghost" icon="dice" onClick={more}>
					Eight more
				</Button>

				<Button variant="soft" onClick={onClose}>
					Done
				</Button>
			</div>

			<p className={styles.said} role="status">
				{said}
			</p>
		</div>
	);
};

/** Where in the grid a variation is, with the middle one left out. */
const placeOf = (index: number) => (index < MIDDLE ? index : index + 1);

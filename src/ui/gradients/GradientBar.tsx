import { useHotkey } from "@tanstack/react-hotkeys";

import { gradientEffectOf } from "#/doc/gradients/gradientEffects";
import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { isForPopover } from "#/editor/asking/typing";
import { effectIn } from "#/editor/gradients/effects";
import { anotherGradient, rearranged, recolored } from "#/editor/gradients/gradientThrows";
import { inPlaceOf } from "#/editor/gradients/loop";
import { nameOfGradient } from "#/editor/gradients/readyGradients";

import { Button, TitleButton, Tooltip, useDialogInFront } from "../kit";
import { useMediaQuery, useStackedLayout, useTinyLayout } from "../shell/useMediaQuery";

import { GradientSize } from "./GradientSize";
import { AdjustShelf } from "./shelves/AdjustShelf";
import { ColorShelf } from "./shelves/ColorShelf";
import { EffectShelf } from "./shelves/EffectShelf";
import { PatternShelf } from "./shelves/PatternShelf";
import { ReadyShelf } from "./shelves/ReadyShelf";
import { ShapeShelf } from "./shelves/ShapeShelf";
import {
	GRADIENT_SHELF_ID,
	GRADIENT_SHELVES,
	type IGradientShelfProps,
	type TGradientShelf,
} from "./shelves/shelves";

import styles from "./GradientBar.module.css";
import shelves from "./shelves/Shelves.module.css";

const SHELF_PARTS = {
	ready: ReadyShelf,
	shape: ShapeShelf,
	colors: ColorShelf,
	adjust: AdjustShelf,
	effects: EffectShelf,
	pattern: PatternShelf,
};

interface IGradientBarProps extends IGradientShelfProps {
	shelf: TGradientShelf | null;
	onShelf: (shelf: TGradientShelf | null) => void;
	windowSize: { width: number; height: number };
}

/** What's under the picture: its name, what there is to change, and the throws. */
export const GradientBar = ({
	gradient,
	onChange,
	lamp,
	onLamp,
	shelf,
	onShelf,
	windowSize,
}: IGradientBarProps) => {
	const isStacked = useStackedLayout();
	const isTiny = useTinyLayout();
	const isLow = useMediaQuery("(max-width: 940px) and (max-height: 500px)");
	const isShort = useMediaQuery("(max-width: 1180px)");
	const hasDialog = useDialogInFront() !== null;
	useHotkey("Escape", (event) => !isForPopover(event) && onShelf(null), {
		enabled: shelf !== null && !hasDialog,
		conflictBehavior: "allow",
		meta: { name: "Close what's out" },
	});
	const toggle = (one: TGradientShelf) => onShelf(shelf === one ? null : one);
	const Shelf = shelf && SHELF_PARTS[shelf];
	const { name } = gradientShapeOf(gradient.shape);
	const title = nameOfGradient(gradient);
	const effects = gradient.effects
		.filter(({ kind }) => kind !== "pattern")
		.map(({ kind }) => gradientEffectOf(kind).name)
		.join(", ");
	const marks: Partial<Record<TGradientShelf, string>> = {
		effects,
		pattern: effectIn(gradient, "pattern") ? "On" : "",
	};
	const size = isStacked ? "xl" : "lg";
	const iconOf = <T,>(icon: T) => (isTiny || isLow ? undefined : icon);

	return (
		<section className={styles.bar} aria-label="Gradient">
			{Shelf && (
				<div id={GRADIENT_SHELF_ID} className={shelves.shelf}>
					<Shelf gradient={gradient} onChange={onChange} lamp={lamp} onLamp={onLamp} />
				</div>
			)}

			<div className={styles.name}>
				<TitleButton
					about={title === name ? "Gradient" : name}
					title={title}
					isOpen={shelf === "ready"}
					aria-controls={shelf === "ready" ? GRADIENT_SHELF_ID : undefined}
					onClick={() => toggle("ready")}
				/>
			</div>

			<div className={styles.shelves}>
				{GRADIENT_SHELVES.map(({ id, name: shelfName, icon }) => (
					<Button
						key={id}
						variant={shelf === id ? "soft" : "ghost"}
						icon={isStacked ? undefined : icon}
						isCompact={!isStacked && isShort}
						mark={marks[id] || null}
						aria-expanded={shelf === id}
						aria-controls={shelf === id ? GRADIENT_SHELF_ID : undefined}
						onClick={() => toggle(id)}
					>
						{shelfName}
					</Button>
				))}

				<GradientSize gradient={gradient} onChange={onChange} windowSize={windowSize} />
			</div>

			<div className={styles.throws}>
				<Tooltip label="The same settings, arranged anew">
					<Button
						size={size}
						variant="soft"
						icon={iconOf("dice")}
						block
						onClick={() => onChange(rearranged(gradient))}
					>
						Shuffle
					</Button>
				</Tooltip>

				<Tooltip label="The same in other colors">
					<Button
						size={size}
						variant="soft"
						icon={iconOf("palette")}
						block
						onClick={() => onChange(recolored(gradient))}
					>
						Recolor
					</Button>
				</Tooltip>

				<Tooltip label="A whole new gradient: its kind, its colors and every setting">
					<Button
						size={size}
						variant="solid"
						icon={iconOf("wand")}
						block
						onClick={() => onChange(inPlaceOf(gradient, anotherGradient(gradient)))}
					>
						Randomize
					</Button>
				</Tooltip>
			</div>
		</section>
	);
};

import { useHotkey } from "@tanstack/react-hotkeys";

import { gradientEffectOf } from "#/doc/gradients/gradientEffects";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { keepsAll } from "#/doc/gradients/keptColors";
import { isForPopover } from "#/editor/asking/typing";
import { effectIn } from "#/editor/gradients/effects";
import { anotherGradient, rearranged, recolored } from "#/editor/gradients/gradientThrows";
import { inPlaceOf } from "#/editor/gradients/loop";
import { nameOfGradient } from "#/editor/gradients/readyGradients";

import { Button, type TIconName, TitleButton, useDialogInFront } from "../kit";
import { useMediaQuery, useStackedLayout, useTinyLayout } from "../shell/useMediaQuery";

import { FromPicture } from "./FromPicture";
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
import { takePicture } from "./usePictureDrop";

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

interface IThrow {
	name: string;
	icon: TIconName;
	hint: string;
	isMain?: boolean;
	thrown: (gradient: TGradient) => TGradient;
	/** Why there's nothing for it to change. */
	whyNot?: (gradient: TGradient) => string | undefined;
}

const THROWS: IThrow[] = [
	{
		name: "Shuffle",
		icon: "dice",
		hint: "The same settings, arranged anew",
		thrown: (gradient) => rearranged(gradient),
	},
	{
		name: "Recolor",
		icon: "palette",
		hint: "The same in other colors",
		thrown: (gradient) => recolored(gradient),
		whyNot: (gradient) => (keepsAll(gradient) ? "Every color is kept" : undefined),
	},
	{
		name: "Randomize",
		icon: "wand",
		hint: "A whole new gradient: its shape, its colors and every setting",
		isMain: true,
		thrown: (gradient) => inPlaceOf(gradient, anotherGradient(gradient)),
	},
];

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
	const hasIconsOnly = isStacked && shelf !== null;

	return (
		<section className={styles.bar} data-open={shelf !== null || undefined} aria-label="Gradient">
			{Shelf && (
				<div id={GRADIENT_SHELF_ID} className={shelves.shelf}>
					<Shelf gradient={gradient} onChange={onChange} lamp={lamp} onLamp={onLamp} />
				</div>
			)}

			<div className={styles.name}>
				<TitleButton
					about={title === name ? "Gradient" : "Example"}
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

				{!isStacked && (
					<FromPicture
						variant="ghost"
						isCompact={isShort}
						onPicture={(picture) => void takePicture(picture, gradient, onChange)}
					/>
				)}
			</div>

			<div className={styles.throws}>
				{THROWS.map(({ name: throwName, icon, hint, isMain, thrown, whyNot }) => (
					<Button
						key={throwName}
						size={hasIconsOnly ? "md" : isStacked ? "xl" : "lg"}
						variant={isMain ? "solid" : "soft"}
						icon={!hasIconsOnly && (isTiny || isLow) ? undefined : icon}
						isCompact={hasIconsOnly}
						hint={hint}
						disabled={Boolean(whyNot?.(gradient))}
						disabledReason={whyNot?.(gradient)}
						block
						onClick={() => onChange(thrown(gradient))}
					>
						{throwName}
					</Button>
				))}
			</div>
		</section>
	);
};

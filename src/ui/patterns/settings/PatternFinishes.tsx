import type { ReactNode } from "react";

import { type IFinishColor } from "#/doc/finishes/finishKinds/kindParts";
import { FINISH_LOOKS, lookOfFinishes } from "#/doc/finishes/finishLooks";
import type { TFinish, TFinishKind } from "#/doc/finishes/finishSchema";
import { finishNameOf } from "#/doc/finishes/finishSettings";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { NO_LOOK, OWN_LOOK, useLookPictures } from "#/render/pictures/useLookPictures";
import { ColorField, Icon, type TIconName, Tooltip } from "#/ui/kit";

import { ImageCanvas } from "../ImageCanvas";

import styles from "./PatternFinishes.module.css";

const namesOf = (finishes: TFinish[]) => finishes.map(finishNameOf).join(", ");

/** A pattern's finishes in a few words, as their tile is named: a look, Custom and what's in it, or None. */
export const finishSummaryOf = (finishes: TFinish[]) =>
	finishes.length === 0
		? "None"
		: (lookOfFinishes(finishes)?.name ?? `Custom (${namesOf(finishes)})`);

/** Why a tile that repeats has none. */
export const NO_FINISH_ON_TILES =
	"A tile that repeats takes no finish: light and folds would end where its copies meet.";

interface IFinishLooksProps {
	settings: TPatternSettings;
	pictureSize: { width: number; height: number };
	onChange: (finishes: TFinish[]) => void;
	/** Clears the pictures as soon as the pattern is another, rather than as each new one is drawn. */
	clearsAtOnce?: boolean;
}

/**
 * The looks as small pictures of the pattern in hand: a click gives it that one's finishes.
 * Those that are no look's have a tile of their own after None, so what's on is always marked.
 */
export const FinishLooks = ({
	settings,
	pictureSize,
	onChange,
	clearsAtOnce,
}: IFinishLooksProps) => {
	const { finishes: given } = settings;
	const inUse = given.length === 0 ? NO_LOOK : (lookOfFinishes(given)?.id ?? OWN_LOOK);
	const isOwn = inUse === OWN_LOOK;
	const pictures = useLookPictures(settings, pictureSize, isOwn ? given : null, clearsAtOnce);
	const all = [
		{ id: NO_LOOK, name: "None", hint: "The pattern as it is.", finishes: [] },
		...(isOwn
			? [{ id: OWN_LOOK, name: "Custom", hint: `Set by hand: ${namesOf(given)}.`, finishes: given }]
			: []),
		...FINISH_LOOKS,
	];

	return (
		<fieldset className={styles.looks} aria-label="Looks">
			{all.map(({ id, name, hint, finishes }) => (
				<Tooltip key={id} label={hint}>
					<button
						type="button"
						className={styles.look}
						aria-pressed={id === inUse}
						onClick={() => onChange(finishes)}
					>
						<ImageCanvas image={pictures.get(id)} className={styles.picture} showsWaiting />

						<span className={styles.name}>{name}</span>
					</button>
				</Tooltip>
			))}
		</fieldset>
	);
};

const KIND_ICONS: Record<TFinishKind, TIconName> = {
	ink: "droplet",
	grain: "spray",
	misprint: "layers",
	glow: "glow",
	light: "sun",
	wear: "eraser",
	folds: "folds",
	screen: "screen",
	split: "exclude",
	pixels: "grid",
	dither: "dot",
	ascii: "text",
	wireframe: "spline",
	glass: "ribs",
};

/** What a finish does, as its row's small picture. */
export const FinishSample = ({ kind }: { kind: TFinishKind }): ReactNode => (
	<span className={styles.sample}>
		<Icon name={KIND_ICONS[kind]} size={13} />
	</span>
);

interface IFinishColorsProps<T> {
	colors: IFinishColor[];
	item: T;
	swatches: string[];
	onChange: (item: T) => void;
}

/** The colors of a finish or of a lamp, each as a field. */
export const FinishColors = <T extends object>({
	colors,
	item,
	swatches,
	onChange,
}: IFinishColorsProps<T>) =>
	colors.map(({ path, name, hint, auto, autoColor }) => {
		const color = item[path as keyof T] as string | null;

		return (
			<ColorField
				key={path}
				label={name}
				hint={auto && color === null ? `${hint} ${auto}` : hint}
				value={color ?? autoColor ?? "#fbf8f1"}
				isAuto={auto !== undefined && color === null}
				onAuto={auto === undefined ? undefined : () => onChange({ ...item, [path]: null })}
				swatches={swatches}
				onChange={(next) => onChange({ ...item, [path]: next })}
			/>
		);
	});

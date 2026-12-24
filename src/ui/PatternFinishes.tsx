import type { ReactNode } from "react";

import { FINISH_LOOKS, lookOfFinishes } from "#/doc/finishLooks";
import { finishNameOf, type IFinishColor } from "#/doc/finishSettings";
import type { TFinish, TFinishKind } from "#/doc/schema";
import type { TPatternSettings } from "#/editor/patterns";
import { NO_LOOK, useLookPictures } from "#/render/useLookPictures";

import { ColorBands } from "./ColorSets";
import { ImageCanvas } from "./ImageCanvas";
import { ColorField, Icon, PictureTile, type TIconName } from "./kit";

import styles from "./PatternFinishes.module.css";

/** A pattern's finishes in a few words: the look they are, or what they are, or None. */
export const finishSummaryOf = (finishes: TFinish[]) =>
	finishes.length === 0
		? "None"
		: (lookOfFinishes(finishes)?.name ?? finishes.map(finishNameOf).join(", "));

interface IFinishLooksProps {
	/** The pattern at rest, which each look is shown on. */
	settings: TPatternSettings;
	pictureSize: { width: number; height: number };
	onChange: (finishes: TFinish[]) => void;
}

/** The looks as small pictures of the pattern in hand: a click gives it that one's finishes. */
export const FinishLooks = ({ settings, pictureSize, onChange }: IFinishLooksProps) => {
	const pictures = useLookPictures(settings, pictureSize);
	const inUse = settings.finishes.length === 0 ? NO_LOOK : lookOfFinishes(settings.finishes)?.id;
	const all = [
		{ id: NO_LOOK, name: "None", hint: "The pattern as it is.", finishes: [] },
		...FINISH_LOOKS,
	];
	return (
		<fieldset className={styles.looks} aria-label="Looks">
			{all.map(({ id, name, hint, finishes }) => {
				// Until its own is drawn, the pattern without a finish, and before that its colors.
				const image = pictures.get(id) ?? pictures.get(NO_LOOK);
				return (
					<PictureTile
						key={id}
						name={name}
						hint={hint}
						isPicked={id === inUse}
						onPick={() => onChange(finishes)}
					>
						<span className={styles.picture}>
							{image ? (
								<ImageCanvas image={image} className={styles.image} />
							) : (
								<ColorBands colors={settings.colors} />
							)}
						</span>
					</PictureTile>
				);
			})}
		</fieldset>
	);
};

const KIND_ICONS: Record<TFinishKind, TIconName> = {
	grain: "spray",
	misprint: "layers",
	glow: "glow",
	light: "sun",
	wear: "eraser",
	folds: "folds",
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
	colors.map(({ path, name, hint, auto }) => {
		const color = item[path as keyof T] as string | null;
		return (
			<ColorField
				key={path}
				label={name}
				hint={auto && color === null ? `${hint} ${auto}` : hint}
				value={color ?? "#fbf8f1"}
				isAuto={auto !== undefined && color === null}
				onAuto={auto === undefined ? undefined : () => onChange({ ...item, [path]: null })}
				swatches={swatches}
				onChange={(next) => onChange({ ...item, [path]: next })}
			/>
		);
	});

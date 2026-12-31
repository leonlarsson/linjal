import { useEffect, useState } from "react";

import { GRADIENT_PALETTES, spreadOut } from "#/doc/gradients/gradientColors";
import { MOST_COLORS, type TGradient, type TGradientColor } from "#/doc/gradients/gradientSchema";
import { keepsAll, keptIn, roundKept } from "#/doc/gradients/keptColors";
import { palettesRound } from "#/doc/gradients/ownPalettes";
import { colorsOfPicture } from "#/editor/gradients/fromPicture";
import {
	evenlySpread,
	hasAllColors,
	turnedRound,
	widestGapIn,
	withColorAt,
} from "#/editor/gradients/gradientStops";

import { Button, PictureTile, Segmented } from "../../kit";
import { atRest } from "../../shell/atRest";
import { CopyColors } from "../CopyColors";
import { FromPicture } from "../FromPicture";
import { SmallGradient } from "../SmallGradient";
import { notifyNoColors } from "../usePictureDrop";

import { DayField } from "./DayField";
import { OwnColors } from "./OwnColors";
import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

const BLENDS: { value: TGradient["blend"]; label: string }[] = [
	{ value: "even", label: "Even" },
	{ value: "light", label: "Light" },
	{ value: "crisp", label: "Crisp" },
	{ value: "rich", label: "Rich" },
];

const inWords = (colors: TGradientColor[]) =>
	[...colors]
		.sort((one, other) => one.at - other.at)
		.map(({ color, at }) => `${color} ${at}`)
		.join();

/** Sets of colors, each as this gradient in them, and what else there is to do with those in hand. */
export const ColorShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const inHand = inWords(gradient.colors);
	const keptNow = JSON.stringify(keptIn(gradient));
	const [keptAtRest, setKeptAtRest] = useState(keptNow);
	// Palettes take a moment to make, which a hand that's changing a kept color doesn't wait for.
	useEffect(() => atRest(() => setKeptAtRest(keptNow), 0), [keptNow]);
	const kept: TGradientColor[] = JSON.parse(keptAtRest);
	const isFull = keepsAll({ colors: kept });
	const sets = [
		{
			label: "Own color sets",
			palettes: isFull ? [] : palettesRound(kept.map(({ color }) => color)),
		},
		{
			label: "Color sets",
			palettes: isFull
				? []
				: GRADIENT_PALETTES.map(({ id, name, colors }) => ({
						id,
						name,
						colors: roundKept(spreadOut(colors), kept),
					})),
		},
	];
	const takeFrom = async (picture: File) => {
		const colors = await colorsOfPicture(picture);

		if (colors) {
			onChange({ ...gradient, colors: roundKept(colors, keptIn(gradient)) });
		} else {
			notifyNoColors();
		}
	};

	return (
		<>
			<div className={styles.heads}>
				<div className={styles.head}>
					<div className={styles.blends}>
						<Segmented
							label="Blend"
							value={gradient.blend}
							options={BLENDS}
							onChange={(blend) => onChange({ ...gradient, blend })}
						/>
					</div>

					<Button
						size="sm"
						variant="ghost"
						icon="plus"
						disabled={hasAllColors(gradient)}
						disabledReason={`${MOST_COLORS} colors are the most`}
						onClick={() => onChange(withColorAt(gradient, widestGapIn(gradient)).gradient)}
					>
						Add color
					</Button>

					<Button
						size="sm"
						variant="ghost"
						icon="flipH"
						isCompact
						onClick={() => onChange(turnedRound(gradient))}
					>
						Reverse
					</Button>

					<Button
						size="sm"
						variant="ghost"
						icon="distributeH"
						isCompact
						onClick={() => onChange(evenlySpread(gradient))}
					>
						Space evenly
					</Button>

					<FromPicture
						label="Colors from a picture…"
						size="sm"
						variant="ghost"
						disabledReason={keepsAll(gradient) ? "Every color is kept" : undefined}
						onPicture={(picture) => void takeFrom(picture)}
					/>

					<CopyColors gradient={gradient} />
				</div>

				<DayField gradient={gradient} onChange={onChange} />
			</div>

			<div className={styles.sets}>
				<OwnColors gradient={gradient} onChange={onChange} />

				{sets.map(
					({ label, palettes }) =>
						palettes.length > 0 && (
							<fieldset key={label} className={styles.tiles} aria-label={label}>
								{palettes.map(({ id, name, colors }) => (
									<PictureTile
										key={id}
										name={name}
										isPicked={inWords(colors) === inHand}
										onPick={() => onChange({ ...gradient, colors })}
									>
										<SmallGradient gradient={{ ...gradient, colors }} />
									</PictureTile>
								))}
							</fieldset>
						),
				)}
			</div>
		</>
	);
};

import { GRADIENT_PALETTES, spreadOut } from "#/doc/gradients/gradientColors";
import { MOST_COLORS, type TGradient } from "#/doc/gradients/gradientSchema";
import { colorsOfPicture } from "#/editor/gradients/fromPicture";
import {
	colorsInOrder,
	evenlySpread,
	hasAllColors,
	turnedRound,
	widestGapIn,
	withColorAt,
} from "#/editor/gradients/gradientStops";

import { Button, PictureTile, Segmented } from "../../kit";
import { CopyColors } from "../CopyColors";
import { FromPicture } from "../FromPicture";
import { SmallGradient } from "../SmallGradient";
import { notifyNoColors } from "../usePictureDrop";

import { DayField } from "./DayField";
import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

const BLENDS: { value: TGradient["blend"]; label: string }[] = [
	{ value: "even", label: "Even" },
	{ value: "light", label: "Light" },
	{ value: "crisp", label: "Crisp" },
	{ value: "rich", label: "Rich" },
];

/** Sets of colors, each as this gradient in them, and what else there is to do with those in hand. */
export const ColorShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const inHand = colorsInOrder(gradient).join();
	const takeFrom = async (picture: File) => {
		const colors = await colorsOfPicture(picture);

		if (colors) {
			onChange({ ...gradient, colors });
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
						onPicture={(picture) => void takeFrom(picture)}
					/>

					<CopyColors gradient={gradient} />
				</div>

				<DayField gradient={gradient} onChange={onChange} />
			</div>

			<fieldset className={styles.tiles} aria-label="Color sets">
				{GRADIENT_PALETTES.map(({ id, name, colors }) => (
					<PictureTile
						key={id}
						name={name}
						isPicked={colors.join() === inHand}
						onPick={() => onChange({ ...gradient, colors: spreadOut(colors) })}
					>
						<SmallGradient gradient={{ ...gradient, colors: spreadOut(colors) }} />
					</PictureTile>
				))}
			</fieldset>
		</>
	);
};

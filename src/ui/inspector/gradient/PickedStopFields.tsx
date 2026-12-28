import { moveStops } from "#/doc/look/gradientStops";
import { clamp } from "#/lib/math";
import { Button, ColorPicker, NumberField, SliderField } from "#/ui/kit";

import type { TPickedStops } from "./usePickedStops";

import styles from "./GradientEditor.module.css";

interface IPickedStopFieldsProps {
	picks: TPickedStops;
	swatches?: string[];
}

/** The settings of the picked stops: the main one's color and place, and what turns them all. */
export const PickedStopFields = ({
	picks: {
		stops,
		primary,
		pickedSet,
		pickedList,
		rank,
		adjustment,
		change,
		adjust,
		recolor,
		matchColor,
		removePicked,
	},
	swatches,
}: IPickedStopFieldsProps) => {
	const primaryStop = stops[primary];

	return (
		<>
			<div className={styles.stopTitle}>
				{`Stop ${rank + 1}${pickedSet.size > 1 ? ` and ${pickedSet.size - 1} more` : ""}`}
			</div>

			<ColorPicker value={primaryStop.color} swatches={swatches} onChange={recolor} />

			<NumberField
				label="Position"
				value={Math.round(primaryStop.offset * 1000) / 10}
				min={0}
				max={100}
				step={0.1}
				suffix="%"
				onChange={(value) =>
					change(moveStops(stops, pickedList, clamp(value / 100, 0, 1) - primaryStop.offset))
				}
			/>

			<SliderField
				label="Hue"
				hint="Turns the hue of every picked stop."
				value={adjustment.hueShift}
				min={-180}
				max={180}
				step={1}
				suffix="°"
				onChange={(hueShift) => adjust({ hueShift })}
			/>

			<SliderField
				label="Lightness"
				hint="Lightens or darkens every picked stop."
				value={Math.round(adjustment.lightness * 100)}
				min={-50}
				max={50}
				step={1}
				suffix="%"
				onChange={(lightness) => adjust({ lightness: lightness / 100 })}
			/>

			<SliderField
				label="Opacity"
				hint="How much of each picked stop's own opacity is kept."
				value={Math.round(adjustment.opacityScale * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				onChange={(opacity) => adjust({ opacityScale: opacity / 100 })}
			/>

			<div className={styles.stopActions}>
				<Button
					size="sm"
					disabled={pickedSet.size < 2}
					about="Gives every picked stop this stop's color, flat. The color picker instead recolors them together and keeps each one's shade."
					onClick={matchColor}
				>
					Same color
				</Button>

				<Button
					size="sm"
					icon="trash"
					disabled={stops.length - pickedSet.size < 2}
					onClick={removePicked}
				>
					{pickedSet.size > 1 ? `Remove ${pickedSet.size} stops` : "Remove stop"}
				</Button>
			</div>
		</>
	);
};

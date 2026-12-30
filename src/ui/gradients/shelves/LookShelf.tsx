import type { TGradient } from "#/doc/gradients/gradientSchema";
import { gradientShapeOf } from "#/doc/gradients/gradientShapes";

import { SliderField } from "../../kit";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

type TSetting = keyof {
	[K in keyof TGradient as TGradient[K] extends number ? K : never]: true;
};

interface ISlider {
	key: TSetting;
	label: string;
	min: number;
	max: number;
	hint?: string;
	/** Shares are shown as hundredths; degrees and seconds as they are. */
	unit?: "°" | "s";
}

const GROUPS: { name: string; sliders: ISlider[] }[] = [
	{
		name: "Shape",
		sliders: [
			{ key: "size", label: "Size", min: 25, max: 400 },
			{ key: "turn", label: "Angle", min: -180, max: 180, unit: "°" },
			{ key: "softness", label: "Softness", min: 0, max: 100 },
			{ key: "folds", label: "Folds", min: 0, max: 100 },
			{ key: "detail", label: "Detail", min: 0, max: 100 },
		],
	},
	{
		name: "Light",
		sliders: [
			{ key: "light", label: "Highlights", min: 0, max: 100 },
			{ key: "film", label: "Rainbow", min: 0, max: 100, hint: "As a soap bubble has." },
			{ key: "exposure", label: "Brightness", min: -100, max: 100 },
			{ key: "contrast", label: "Contrast", min: -100, max: 100 },
			{ key: "grain", label: "Grain", min: 0, max: 100 },
		],
	},
	{
		name: "Color",
		sliders: [
			{ key: "saturation", label: "Saturation", min: -100, max: 100 },
			{ key: "hue", label: "Hue", min: -180, max: 180, unit: "°" },
		],
	},
	{
		name: "Motion",
		sliders: [
			{ key: "sway", label: "Sway", min: 0, max: 100, hint: "How far it moves as it plays." },
			{
				key: "loopSeconds",
				label: "Loop",
				min: 2,
				max: 60,
				unit: "s",
				hint: "How long until it's back where it began.",
			},
		],
	},
];

/** Every number of a gradient, in the words of the shape it has. */
export const LookShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const { names } = gradientShapeOf(gradient.shape);

	return (
		<div className={styles.groups}>
			{GROUPS.map(({ name, sliders }) => (
				<fieldset key={name} className={styles.group}>
					<legend className={styles.legend}>{name}</legend>

					{sliders.map(({ key, label, min, max, unit, hint }) => {
						const by = unit ? 1 : 100;

						return (
							<SliderField
								key={key}
								label={names?.[key as keyof typeof names] ?? label}
								value={Math.round(gradient[key] * by)}
								min={min}
								max={max}
								step={1}
								suffix={unit ?? (key === "size" ? "%" : undefined)}
								hint={hint}
								onChange={(value) => onChange({ ...gradient, [key]: value / by })}
							/>
						);
					})}
				</fieldset>
			))}
		</div>
	);
};

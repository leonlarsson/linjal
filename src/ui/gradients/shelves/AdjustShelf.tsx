import type { TGradient } from "#/doc/gradients/gradientSchema";
import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { isScreenWide } from "#/render/gradients/wideColor";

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
	/** Shares are shown as hundredths; degrees and seconds as they are. */
	unit?: "°" | "s";
}

const GROUPS: { name: string; sliders: ISlider[] }[] = [
	{
		name: "Form",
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
			{ key: "film", label: "Rainbow", min: 0, max: 100 },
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
			{ key: "vividness", label: "Vividness", min: 0, max: 100 },
			{ key: "blackness", label: "True black", min: 0, max: 100 },
		],
	},
	{
		name: "Motion",
		sliders: [
			{ key: "sway", label: "Sway", min: 0, max: 100 },
			{ key: "zoom", label: "Zoom", min: -100, max: 100 },
			{ key: "rewind", label: "Rewind", min: 0, max: 100 },
			{
				key: "loopSeconds",
				label: "Loop length",
				min: 2,
				max: 120,
				unit: "s",
			},
		],
	},
];

/** Why a setting does nothing just now, or nothing where it does. */
const whyNot = (key: TSetting, { others, bends, ribbons }: TGradient) => {
	if ((key === "rewind" || key === "zoom") && others.length > 0) {
		return "Only with one gradient in the loop";
	}

	if (key === "rewind" && bends.length + ribbons.length === 0) {
		return "No bends or ribbons yet";
	}

	return key === "vividness" && !isScreenWide()
		? "This screen can't show stronger colors"
		: undefined;
};

/** Every number of a gradient, in the words of the shape it has. */
export const AdjustShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const { names } = gradientShapeOf(gradient.shape);

	return (
		<div className={styles.groups}>
			{GROUPS.map(({ name, sliders }) => (
				<fieldset key={name} className={styles.group}>
					<legend className={styles.legend}>{name}</legend>

					{sliders.map(({ key, label, min, max, unit }) => {
						const by = unit ? 1 : 100;
						const why = whyNot(key, gradient);

						return (
							<SliderField
								key={key}
								label={names?.[key as keyof typeof names] ?? label}
								value={Math.round(gradient[key] * by)}
								min={min}
								max={max}
								step={1}
								disabled={why !== undefined}
								hint={why}
								suffix={unit ?? (key === "size" ? "%" : undefined)}
								onChange={(value) => onChange({ ...gradient, [key]: value / by })}
							/>
						);
					})}
				</fieldset>
			))}
		</div>
	);
};

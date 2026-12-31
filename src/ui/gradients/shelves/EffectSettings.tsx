import { gradientEffectOf } from "#/doc/gradients/gradientEffects";
import type { TGradientEffect } from "#/doc/gradients/gradientSchema";
import { withPlaceCount } from "#/editor/gradients/effectPlaces";
import { withEffect, withoutEffect } from "#/editor/gradients/effects";

import { Button, SegmentedField, SliderField } from "../../kit";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

interface IEffectSettingsProps extends IGradientShelfProps {
	effect: TGradientEffect;
}

/** All there is to set on one of a gradient's effects, beside the ones to choose from. */
export const EffectSettings = ({ gradient, effect, onChange }: IEffectSettingsProps) => {
	const about = gradientEffectOf(effect.kind);
	const { places } = about;
	const change = (patch: Partial<TGradientEffect>) =>
		onChange(withEffect(gradient, effect.kind, patch));

	return (
		<fieldset className={styles.settings} aria-label={about.name}>
			<div className={styles.settingsHead}>
				<span className={styles.legend}>{about.name}</span>

				<Button
					size="sm"
					variant="ghost"
					icon="trash"
					onClick={() => onChange(withoutEffect(gradient, effect.kind))}
				>
					Remove
				</Button>
			</div>

			{about.canBeLine && (
				<SegmentedField
					label="Shape"
					value={effect.isLine ? "line" : "place"}
					options={[
						{ value: "place", label: "Round" },
						{ value: "line", label: "Line" },
					]}
					onChange={(shape) => change({ isLine: shape === "line" })}
				/>
			)}

			{about.amount !== "On" && (
				<SliderField
					label={about.amount}
					value={Math.round(effect.amount * 100)}
					min={about.goesBothWays ? -100 : 0}
					max={100}
					step={1}
					onChange={(amount) => change({ amount: amount / 100 })}
				/>
			)}

			{about.size && (
				<SliderField
					label={about.size}
					value={Math.round(effect.size * 100)}
					min={0}
					max={100}
					step={1}
					onChange={(size) => change({ size: size / 100 })}
				/>
			)}

			{about.hasAngle && (
				<SliderField
					label="Angle"
					value={Math.round(effect.angle)}
					min={-180}
					max={180}
					step={1}
					suffix="°"
					onChange={(angle) => change({ angle })}
				/>
			)}

			{about.trait && (
				<SliderField
					label={about.trait}
					value={Math.round(effect.trait * 100)}
					min={0}
					max={100}
					step={1}
					onChange={(trait) => change({ trait: trait / 100 })}
				/>
			)}

			{places && places.most > 1 && (
				<SliderField
					label="Places"
					value={effect.places.length}
					min={1}
					max={places.most}
					step={1}
					onChange={(count) => onChange(withPlaceCount(gradient, effect, count))}
				/>
			)}
		</fieldset>
	);
};

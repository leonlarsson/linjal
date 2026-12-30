import { useState } from "react";

import {
	GRADIENT_EFFECT_LIST,
	gradientEffectOf,
} from "#/doc/gradients/gradientEffects";
import type {
	TGradient,
	TGradientEffect,
	TGradientEffectKind,
} from "#/doc/gradients/gradientSchema";

import { Button, PictureTile, SliderField } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

const madeOf = (kind: TGradientEffectKind): TGradientEffect => {
	const { starts } = gradientEffectOf(kind);

	return { id: kind, kind, amount: starts.amount, size: starts.size, angle: starts.angle ?? 0 };
};

const withEffect = (gradient: TGradient, kind: TGradientEffectKind): TGradient => ({
	...gradient,
	effects: [...gradient.effects.filter((one) => one.kind !== kind), madeOf(kind)],
});

/** What can lie over a gradient, each as it would look, with the settings of the one last picked. */
export const EffectShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const [last, setLast] = useState<TGradientEffectKind | null>(null);
	const { effects } = gradient;
	const inHand = effects.find(({ kind }) => kind === last) ?? effects.at(-1);
	const about = inHand && gradientEffectOf(inHand.kind);
	const change = (patch: Partial<TGradientEffect>) =>
		onChange({
			...gradient,
			effects: effects.map((one) => (one === inHand ? { ...one, ...patch } : one)),
		});

	return (
		<div className={styles.effects}>
			<fieldset className={styles.tiles} aria-label="Effects">
				{GRADIENT_EFFECT_LIST.map(({ id, name, line }) => {
					const isOn = effects.some(({ kind }) => kind === id);

					return (
						<PictureTile
							key={id}
							name={name}
							about={line}
							isPicked={isOn}
							onPick={() => {
								// One that's on is taken in hand first, and only then away.
								if (!isOn) {
									onChange(withEffect(gradient, id));
								} else if (inHand?.kind === id) {
									onChange({ ...gradient, effects: effects.filter(({ kind }) => kind !== id) });
								}

								setLast(id);
							}}
						>
							<SmallGradient gradient={isOn ? gradient : withEffect(gradient, id)} />
						</PictureTile>
					);
				})}
			</fieldset>

			<fieldset className={styles.settings} aria-label={about ? about.name : "Effect"}>
				{inHand && about ? (
					<>
						<div className={styles.settingsHead}>
							<span className={styles.legend}>{about.name}</span>

							<Button
								size="sm"
								variant="ghost"
								icon="trash"
								onClick={() =>
									onChange({ ...gradient, effects: effects.filter((one) => one !== inHand) })
								}
							>
								Remove
							</Button>
						</div>

						{about.amount !== "On" && (
							<SliderField
								label={about.amount}
								value={Math.round(inHand.amount * 100)}
								min={about.goesBothWays ? -100 : 0}
								max={100}
								step={1}
								onChange={(amount) => change({ amount: amount / 100 })}
							/>
						)}

						{about.size && (
							<SliderField
								label={about.size}
								value={Math.round(inHand.size * 100)}
								min={0}
								max={100}
								step={1}
								onChange={(size) => change({ size: size / 100 })}
							/>
						)}

						{about.hasAngle && (
							<SliderField
								label="Angle"
								value={Math.round(inHand.angle)}
								min={-180}
								max={180}
								step={1}
								suffix="°"
								onChange={(angle) => change({ angle })}
							/>
						)}
					</>
				) : (
					<p className={styles.none}>Pick an effect to put it on. They go together too.</p>
				)}
			</fieldset>
		</div>
	);
};

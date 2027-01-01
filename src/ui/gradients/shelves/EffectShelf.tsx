import { useState } from "react";

import { GRADIENT_EFFECT_LIST } from "#/doc/gradients/gradientEffects";
import type { TGaze } from "#/doc/gradients/gradientGaze";
import type { TGradientEffect, TGradientEffectKind } from "#/doc/gradients/gradientSchema";
import { placeName } from "#/editor/gradients/effectPlaces";
import { effectIn, withEffect, withoutEffect } from "#/editor/gradients/effects";

import { PictureTile } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import { EffectSettings } from "./EffectSettings";
import { LampSettings } from "./LampSettings";
import type { IGradientShelfProps } from "./shelves";
import { TilesAndSettings } from "./TilesAndSettings";

// A pattern has a shelf of its own.
const CHOICES = GRADIENT_EFFECT_LIST.filter(({ id }) => id !== "pattern");

/** Looked at from straight on, one with depth is as it was. */
const FROM_ASIDE: TGaze = [0.9, 0.3];

/** What can lie over a gradient, each as it would look, with the settings of the one last picked. */
export const EffectShelf = ({ gradient, onChange, lamp, onLamp }: IGradientShelfProps) => {
	const [last, setLast] = useState<TGradientEffectKind | null>(null);
	const effects = gradient.effects.filter(({ kind }) => kind !== "pattern");
	// What one was set to when it was turned off, for when it's turned on again.
	const [wereSetTo, setWereSetTo] = useState<Partial<Record<TGradientEffectKind, TGradientEffect>>>(
		{},
	);
	const inHand = effects.find(({ kind }) => kind === last) ?? effects.at(-1);

	const withOneMore = (id: TGradientEffectKind) => {
		const { id: _id, ...wasSetTo } = wereSetTo[id] ?? {};

		return withEffect(gradient, id, wasSetTo);
	};

	/** Shows the settings of one, which is turned on if it isn't yet. */
	const pick = (id: TGradientEffectKind) => {
		setLast(id);
		const isOn = effectIn(gradient, id) !== undefined;
		const next = isOn ? gradient : withOneMore(id);
		const effect = effectIn(next, id);

		if (!isOn) {
			onChange(next);
		}

		if (effect && effect.places.length > 0) {
			onLamp?.(placeName(effect, effect.places[0]));
		}
	};

	const toggle = (id: TGradientEffectKind) => {
		const effect = effectIn(gradient, id);

		if (!effect) {
			pick(id);

			return;
		}

		setWereSetTo({ ...wereSetTo, [id]: effect });
		onChange(withoutEffect(gradient, id));
	};

	return (
		<TilesAndSettings
			label="Effects"
			inHand={CHOICES.findIndex(({ id }) => id === inHand?.kind)}
			settings={
				inHand && (
					<>
						<EffectSettings gradient={gradient} effect={inHand} onChange={onChange} />

						{inHand.kind === "lamps" && (
							<LampSettings gradient={gradient} onChange={onChange} lamp={lamp} onLamp={onLamp} />
						)}
					</>
				)
			}
		>
			{CHOICES.map(({ id, name }) => {
				const isOn = effects.some(({ kind }) => kind === id);

				return (
					<PictureTile
						key={id}
						name={name}
						isPicked={inHand?.kind === id}
						isOn={isOn}
						onToggle={() => toggle(id)}
						onPick={() => pick(id)}
					>
						<SmallGradient
							gradient={isOn ? gradient : withOneMore(id)}
							gaze={id === "depth" ? FROM_ASIDE : undefined}
						/>
					</PictureTile>
				);
			})}
		</TilesAndSettings>
	);
};

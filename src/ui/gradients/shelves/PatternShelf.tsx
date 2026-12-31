import { useState } from "react";

import { effectIn, withEffect, withoutEffect } from "#/editor/gradients/effects";
import { GRADIENT_PATTERNS } from "#/editor/gradients/gradientPatterns";
import { lastToSeeThrough } from "#/editor/gradients/patternOfGradient";

import { PictureTile } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import { EffectSettings } from "./EffectSettings";
import type { IGradientShelfProps } from "./shelves";
import { TilesAndSettings } from "./TilesAndSettings";

/** The patterns a gradient can be seen through, the one last worked on in Patterns first. */
export const PatternShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const [last] = useState(() => lastToSeeThrough(gradient));
	const inHand = effectIn(gradient, "pattern");
	const isReady = GRADIENT_PATTERNS.some(({ id }) => id === inHand?.pattern);
	const own = [...new Set([last, isReady ? "" : (inHand?.pattern ?? "")])].filter(Boolean);
	const choices = [
		...own.map((id) => ({ id, name: id === last ? "Your pattern" : "Its pattern" })),
		...GRADIENT_PATTERNS,
	];

	return (
		<TilesAndSettings
			label="Patterns"
			inHand={choices.findIndex(({ id }) => id === inHand?.pattern)}
			settings={
				inHand && <EffectSettings gradient={gradient} effect={inHand} onChange={onChange} />
			}
		>
			{choices.map(({ id, name }) => {
				const isOn = inHand?.pattern === id;

				return (
					<PictureTile
						key={id}
						name={name}
						isPicked={isOn}
						onPick={() =>
							onChange(
								isOn
									? withoutEffect(gradient, "pattern")
									: withEffect(gradient, "pattern", { pattern: id }),
							)
						}
					>
						<SmallGradient gradient={withEffect(gradient, "pattern", { pattern: id })} />
					</PictureTile>
				);
			})}
		</TilesAndSettings>
	);
};

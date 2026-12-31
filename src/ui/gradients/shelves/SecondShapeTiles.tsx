import type { TSecondShape } from "#/doc/gradients/gradientSchema";
import { GRADIENT_SHAPE_LIST, gradientShapeOf } from "#/doc/gradients/gradientShapes";
import {
	MEETING_LIST,
	reseeded,
	secondOf,
	withoutSecondShape,
	withSecondAs,
	withSecondShape,
	withShapesSwapped,
} from "#/editor/gradients/secondShape";
import { newSeed } from "#/lib/newSeed";

import { Button, PictureTile, Segmented, SliderField } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import type { IGradientShelfProps } from "./shelves";
import { TilesAndSettings } from "./TilesAndSettings";

import styles from "./Shelves.module.css";

const MEETINGS = MEETING_LIST.map(({ id, name }) => ({ value: id, label: name }));

interface ISecondShapeSettingsProps extends IGradientShelfProps {
	second: TSecondShape;
}

const SecondShapeSettings = ({ gradient, second, onChange }: ISecondShapeSettingsProps) => {
	const { name } = gradientShapeOf(second.shape);
	const change = (patch: Partial<TSecondShape>) => onChange(withSecondAs(gradient, patch));

	return (
		<fieldset className={styles.settings} aria-label={name}>
			<div className={styles.settingsHead}>
				<span className={styles.legend}>{name}</span>

				<Button
					size="sm"
					variant="ghost"
					icon="trash"
					onClick={() => onChange(withoutSecondShape(gradient))}
				>
					Remove
				</Button>
			</div>

			<Segmented
				label="How they meet"
				value={second.meets}
				options={MEETINGS}
				onChange={(meets) => change({ meets })}
			/>

			<SliderField
				label="Amount"
				value={Math.round(second.amount * 100)}
				min={0}
				max={100}
				step={1}
				onChange={(amount) => change({ amount: amount / 100 })}
			/>

			<SliderField
				label="Size"
				value={Math.round(second.size * 100)}
				min={25}
				max={400}
				step={1}
				suffix="%"
				onChange={(size) => change({ size: size / 100 })}
			/>

			<SliderField
				label="Angle"
				value={Math.round(second.turn)}
				min={-180}
				max={180}
				step={1}
				suffix="°"
				onChange={(turn) => change({ turn })}
			/>

			<div className={styles.lamps}>
				<Button
					size="sm"
					variant="ghost"
					icon="dice"
					hint="This shape arranged anew"
					onClick={() => change(reseeded([second], newSeed())[0])}
				>
					Shuffle
				</Button>

				<Button
					size="sm"
					variant="ghost"
					icon="replace"
					hint="Each shape in the other's place"
					onClick={() => onChange(withShapesSwapped(gradient))}
				>
					Swap
				</Button>
			</div>
		</fieldset>
	);
};

/** Every shape as a second one in the gradient in hand, and how the two meet. */
export const SecondShapeTiles = ({ gradient, onChange }: IGradientShelfProps) => {
	const second = secondOf(gradient);

	return (
		<TilesAndSettings
			label="Second shapes"
			inHand={GRADIENT_SHAPE_LIST.findIndex(({ id }) => id === second?.shape)}
			settings={
				second && <SecondShapeSettings gradient={gradient} second={second} onChange={onChange} />
			}
		>
			{GRADIENT_SHAPE_LIST.map(({ id, name }) => {
				const isPicked = id === second?.shape;

				return (
					<PictureTile
						key={id}
						name={name}
						isPicked={isPicked}
						onPick={() =>
							onChange(isPicked ? withoutSecondShape(gradient) : withSecondShape(gradient, id))
						}
					>
						<SmallGradient
							gradient={
								isPicked
									? gradient
									: { ...withSecondShape(gradient, id), bends: [], effects: [], ribbons: [] }
							}
						/>
					</PictureTile>
				);
			})}
		</TilesAndSettings>
	);
};

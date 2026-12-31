import { rampStops } from "#/doc/gradients/gradientRamp";
import { MOST_LETTERS, MOST_RIBBONS, type TGradient } from "#/doc/gradients/gradientSchema";
import { writes } from "#/doc/gradients/gradientWords";
import { RIBBON_WIDTH, type TCloth, withRibbon, written } from "#/editor/gradients/ribbons";
import { GRADIENTS_CAN_HAVE_TEXT } from "#/lib/app";

import { SliderField, TextField } from "../../kit";

import { OverTools } from "./OverTools";

import styles from "./RibbonBar.module.css";

interface IRibbonBarProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
	/** The ribbon in hand, if there is one: else it's all about the next. */
	picked: string | null;
	onPick: (id: string) => void;
	width: number;
	onWidth: (width: number) => void;
	cloth: TCloth;
	onCloth: (cloth: TCloth) => void;
}

/** What the ribbon in hand is made of, and the next one too. */
export const RibbonBar = ({
	gradient,
	onChange,
	picked,
	onPick,
	width,
	onWidth,
	cloth,
	onCloth,
}: IRibbonBarProps) => {
	const ribbon = gradient.ribbons.find(({ id }) => id === picked);
	const { tone, twist } = ribbon ?? cloth;
	const change = (patch: Partial<TCloth>) => {
		onCloth({ tone, twist, ...patch });

		if (ribbon) {
			onChange(withRibbon(gradient, ribbon.id, patch));
		}
	};

	const write = (text: string) => {
		if (text === (ribbon?.text ?? "") || (!ribbon && !writes({ text }))) {
			return;
		}

		const made = written(gradient, ribbon?.id ?? null, text, { ...cloth, width });
		onChange(made.gradient);
		onPick(made.id);
	};
	const isFull = !ribbon && gradient.ribbons.length >= MOST_RIBBONS;

	return (
		<OverTools label="Ribbon">
			<div className={styles.fields}>
				{GRADIENTS_CAN_HAVE_TEXT && (
					<TextField
						label="Text"
						value={ribbon?.text ?? ""}
						maxLength={MOST_LETTERS}
						disabled={isFull}
						onType={write}
						onChange={write}
					/>
				)}

				<SliderField
					label="Width"
					value={Math.round((ribbon?.width ?? width) * 100)}
					min={RIBBON_WIDTH.min * 100}
					max={RIBBON_WIDTH.max * 100}
					sliderMax={60}
					step={1}
					onChange={(value) => {
						onWidth(value / 100);

						if (ribbon) {
							onChange(withRibbon(gradient, ribbon.id, { width: value / 100 }));
						}
					}}
				/>

				<SliderField
					label="Twist"
					value={Math.round(twist * 100)}
					min={0}
					max={100}
					step={1}
					onChange={(value) => change({ twist: value / 100 })}
				/>

				<SliderField
					label="Color"
					value={Math.round(tone * 100)}
					min={0}
					max={100}
					step={1}
					track={
						<span
							className={styles.colors}
							data-pictured=""
							style={{
								background: `linear-gradient(to right, ${rampStops(gradient, 16).join()})`,
							}}
						/>
					}
					onChange={(value) => change({ tone: value / 100 })}
				/>
			</div>
		</OverTools>
	);
};

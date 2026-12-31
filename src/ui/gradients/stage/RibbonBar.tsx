import { rampStops } from "#/doc/gradients/gradientRamp";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { RIBBON_WIDTH, type TCloth, withRibbon } from "#/editor/gradients/ribbons";

import { SliderField } from "../../kit";

import { OverTools } from "./OverTools";

import styles from "./RibbonBar.module.css";

interface IRibbonBarProps {
	gradient: TGradient;
	onChange: (gradient: TGradient) => void;
	/** The ribbon in hand, if there is one: else it's all about the next. */
	picked: string | null;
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

	return (
		<OverTools label="Ribbon">
			<div className={styles.sliders}>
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

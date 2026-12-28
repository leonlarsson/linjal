import { isGradient } from "#/doc/look/paint/gradients";
import {
	gradientTargetOf,
	paintOfTarget,
	setPaintOfTarget,
	type TGradient,
} from "#/editor/canvas/gradientHandles";
import { useEditor } from "#/editor/store/store";
import { Button, ColorWell, LabeledSwitch } from "#/ui/kit";

import styles from "../OptionsBar.module.css";

export const GradientSettings = () => {
	// Read so the bar follows the document, the playhead and the selection.
	useEditor((s) => s.doc);
	useEditor((s) => s.time);
	useEditor((s) => s.selection);
	const picked = useEditor((s) => s.pickedStop);
	const palette = useEditor((s) => s.doc.palette);
	const state = useEditor.getState();
	const target = gradientTargetOf(state);
	const paint = target ? paintOfTarget(state, target) : null;
	const gradient = isGradient(paint) ? paint : null;
	const index = gradient ? Math.min(picked, gradient.stops.length - 1) : 0;
	const set = (next: TGradient, coalesce?: string) => {
		if (target) {
			setPaintOfTarget(target, next, coalesce);
		}
	};

	return (
		<>
			<LabeledSwitch
				label="Radial"
				checked={gradient?.kind === "radial"}
				disabled={!gradient}
				onChange={(isRadial) => {
					if (!gradient) {
						return;
					}

					const { stops, span } = gradient;
					set(
						isRadial
							? { kind: "radial", stops, span, gradientCenter: [0.5, 0.5], gradientRadius: 0.6 }
							: { kind: "linear", stops, span, gradientAngle: 0 },
					);
				}}
			/>

			<span className={styles.named}>
				<ColorWell
					label="Stop color"
					color={gradient?.stops[index]?.color ?? null}
					swatches={palette}
					onChange={(color) => {
						if (gradient) {
							set(
								{
									...gradient,
									stops: gradient.stops.map((stop, i) => (i === index ? { ...stop, color } : stop)),
								},
								`gradient-stop-color-${index}`,
							);
						}
					}}
				/>

				<span>Stop color</span>
			</span>

			<Button
				variant="ghost"
				icon="flipH"
				disabled={!gradient}
				onClick={() => {
					if (gradient) {
						set({
							...gradient,
							stops: gradient.stops.map((stop) => ({ ...stop, offset: 1 - stop.offset })),
						});
					}
				}}
			>
				Reverse
			</Button>
		</>
	);
};

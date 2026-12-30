import { Button, Popover, SelectField, VectorField } from "../kit";
import { SIZES } from "../patterns/page/sizes";
import { useMediaQuery, useStackedLayout } from "../shell/useMediaQuery";

import type { IGradientShelfProps } from "./shelves/shelves";

import styles from "./GradientSize.module.css";

const LEAST_SIDE = 16;
const MOST_SIDE = 8192;

interface IGradientSizeProps extends IGradientShelfProps {
	/** What fills the window as it is. */
	windowSize: { width: number; height: number };
}

/** How large the picture is, which its files are made in, and what shape it has. */
export const GradientSize = ({ gradient, onChange, windowSize }: IGradientSizeProps) => {
	const isStacked = useStackedLayout();
	const isShort = useMediaQuery("(max-width: 1180px)");
	const { width, height } = gradient;
	const isWindow = width === windowSize.width && height === windowSize.height;
	const preset = SIZES.find((size) => size.width === width && size.height === height);
	const pick = (id: string) => {
		const size = id === "window" ? windowSize : SIZES.find(({ value }) => value === id);

		if (size) {
			onChange({ ...gradient, width: size.width, height: size.height });
		}
	};

	return (
		<Popover
			side="top"
			align="center"
			label="Size"
			trigger={
				<Button
					variant="ghost"
					icon={isStacked ? undefined : "artboard"}
					isCompact={!isStacked && isShort}
					hint={`How large its files are: ${width} × ${height} px`}
				>
					Size
				</Button>
			}
		>
			<div className={styles.fields}>
				<SelectField
					label="Size"
					value={isWindow ? "window" : (preset?.value ?? "custom")}
					options={[
						{ value: "window", label: "This window" },
						...SIZES.map((size) => ({
							value: size.value as string,
							label: `${size.name} · ${size.width} × ${size.height}`,
						})),
						{ value: "custom", label: "Custom", disabled: true },
					]}
					onChange={pick}
				/>

				<VectorField
					label="Sides"
					labels={["W", "H"]}
					value={[width, height]}
					min={LEAST_SIDE}
					max={MOST_SIDE}
					suffix="px"
					onChange={([wide, high]) =>
						onChange({ ...gradient, width: Math.round(wide), height: Math.round(high) })
					}
				/>
			</div>
		</Popover>
	);
};

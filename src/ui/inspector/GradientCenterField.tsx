import type { ReactNode } from "react";

import type { TPaint } from "#/doc/schema/paint";
import { VectorField } from "#/ui/kit";

interface IGradientCenterFieldProps {
	value: Extract<TPaint, { kind: "conic" | "radial" }>;
	action?: ReactNode;
	onChange: (value: TPaint) => void;
}

/** Where a gradient that runs round a middle, or out from one, has it. */
export const GradientCenterField = ({ value, action, onChange }: IGradientCenterFieldProps) => (
	<VectorField
		label="Center"
		action={action}
		value={[Math.round(value.gradientCenter[0] * 100), Math.round(value.gradientCenter[1] * 100)]}
		step={1}
		suffix="%"
		onChange={([x, y]) => onChange({ ...value, gradientCenter: [x / 100, y / 100] })}
	/>
);

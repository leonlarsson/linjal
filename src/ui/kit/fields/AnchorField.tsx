import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { type ReactNode, useId } from "react";

import { useDescription } from "./description";
import { Field } from "./Field";

import styles from "./Fields.module.css";

/** A place in a box as shares of it: [0, 0] its top left, [0.5, 0.5] its center. */
type TAnchorPoint = [number, number];

const ANCHORS: { value: string; name: string; point: TAnchorPoint }[] = [
	{ value: "0,0", name: "Top left", point: [0, 0] },
	{ value: "0.5,0", name: "Top", point: [0.5, 0] },
	{ value: "1,0", name: "Top right", point: [1, 0] },
	{ value: "0,0.5", name: "Left", point: [0, 0.5] },
	{ value: "0.5,0.5", name: "Center", point: [0.5, 0.5] },
	{ value: "1,0.5", name: "Right", point: [1, 0.5] },
	{ value: "0,1", name: "Bottom left", point: [0, 1] },
	{ value: "0.5,1", name: "Bottom", point: [0.5, 1] },
	{ value: "1,1", name: "Bottom right", point: [1, 1] },
];

interface IAnchorPadProps {
	/** The accessible name, or `labelledBy` for the id of the element that names it. */
	label?: string;
	labelledBy?: string;
	value: TAnchorPoint;
	onChange: (value: TAnchorPoint) => void;
	disabled?: boolean;
}

/** The nine places of a box to pick one of, laid out as they lie in it. */
export const AnchorPad = ({ label, labelledBy, value, onChange, disabled }: IAnchorPadProps) => {
	const description = useDescription();

	return (
		<RadioGroup
			className={styles.anchorPad}
			aria-label={label}
			aria-labelledby={labelledBy}
			aria-description={description}
			value={value.join()}
			disabled={disabled}
			onValueChange={(next) => {
				const picked = ANCHORS.find((anchor) => anchor.value === next);

				if (picked) {
					onChange(picked.point);
				}
			}}
		>
			{ANCHORS.map((anchor) => (
				<Radio.Root
					key={anchor.value}
					value={anchor.value}
					className={styles.anchor}
					aria-label={anchor.name}
				>
					<span className={styles.anchorDot} />
				</Radio.Root>
			))}
		</RadioGroup>
	);
};

interface IAnchorFieldProps extends Pick<IAnchorPadProps, "value" | "onChange" | "disabled"> {
	label: string;
	action?: ReactNode;
	hint?: ReactNode;
}

/** Which of a box's nine places holds still, as a row. */
export const AnchorField = ({
	label,
	value,
	onChange,
	disabled,
	action,
	hint,
}: IAnchorFieldProps) => {
	const labelId = useId();

	return (
		<Field label={label} labelId={labelId} action={action} hint={hint} disabled={disabled}>
			<AnchorPad labelledBy={labelId} value={value} onChange={onChange} disabled={disabled} />
		</Field>
	);
};

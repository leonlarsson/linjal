import type { ReactNode } from "react";

import type { TOwnSetting } from "#/doc/patterns/settings/kinds";
import { ColorField, SegmentedField, SelectField, SliderField, SwitchField } from "#/ui/kit";

/**
 * A field with more choices than this, or more letters in them, has them in a list, since they'd be
 * cut short side by side.
 */
const MOST_SEGMENTS = 5;

const MOST_SEGMENT_LETTERS = 25;

interface IChoiceFieldProps {
	label: string;
	hint: string;
	value: string;
	options: { value: string; label: string }[];
	disabled?: boolean;
	onChange: (value: string) => void;
}

/** A choice of a few: side by side while they fit, else a list. */
export const ChoiceField = (props: IChoiceFieldProps) =>
	props.options.length > MOST_SEGMENTS ||
	(props.options.length === MOST_SEGMENTS &&
		props.options.reduce((sum, one) => sum + one.label.length, 0) > MOST_SEGMENT_LETTERS) ? (
		<SelectField {...props} />
	) : (
		<SegmentedField {...props} />
	);

interface IOwnFieldProps {
	setting: Omit<TOwnSetting<never>, "whyOff">;
	value: unknown;
	/** Why it changes nothing just now, or null when it does. */
	off: string | null;
	/** The choices there are just now, where that isn't all of them. */
	options?: { value: string; label: string }[];
	action?: ReactNode;
	/** What fills the track of one that's a slider. */
	track?: ReactNode;
	onChange: (value: unknown) => void;
}

/** The field of a setting only one kind goes by, made from its entry in the list of them. */
export const OwnField = ({
	setting: one,
	value,
	off,
	options,
	action,
	track,
	onChange,
}: IOwnFieldProps) => {
	const setting = one as TOwnSetting<never>;
	const common = {
		label: setting.label ?? setting.name,
		hint: off ?? setting.hint,
		disabled: !!off,
	};

	if (setting.type === "switch") {
		return <SwitchField {...common} checked={value as boolean} onChange={onChange} />;
	}

	if (setting.type === "color") {
		return (
			<ColorField
				{...common}
				value={(value as string | null) ?? setting.autoColor}
				isAuto={value === null}
				onAuto={() => onChange(null)}
				onChange={onChange}
			/>
		);
	}

	if (setting.type === "choice") {
		return (
			<ChoiceField
				{...common}
				value={value as string}
				options={options ?? setting.options}
				onChange={onChange}
			/>
		);
	}

	const { min, max, step, suffix, comesRound, by = 1 } = setting;
	// Without the odd digits a share times a hundred leaves.
	const whole = Math.round((value as number) * by * 100) / 100;
	const shown = comesRound ? Math.round((whole % comesRound) * 100) / 100 : whole;

	return (
		<SliderField
			{...common}
			action={action}
			value={shown}
			min={min}
			max={max}
			step={step}
			suffix={suffix}
			track={track}
			onChange={(next) => onChange(Math.round((next / by) * 1e6) / 1e6)}
		/>
	);
};

import type { ComponentProps } from "react";

import { variantOf } from "#/doc/patterns/kinds/kinds";

import { HeldNote } from "../PatternHolds";
import { RepeatFields } from "../RepeatFields";
import { SeedField } from "../SeedField";
import { Group } from "../SettingsGroup";
import { useSettingsPanel } from "../settingsPanel";
import { SEED_HINT } from "../Throws";

import { SimpleKindSections } from "./KindSections";
import {
	CenterField,
	CountField,
	GapField,
	HeightField,
	LayoutOwnFields,
	MarkShapeField,
	ShadingField,
	SimpleOwnFields,
	SizeField,
	StrayField,
	StyleField,
	TwistField,
} from "./LayoutFields";
import { DraftFields } from "./OwnSections";

interface ILayoutSectionProps {
	seed: Pick<ComponentProps<typeof SeedField>, "value" | "onChange" | "word">;
}

/** How a pattern is drawn: its style, how large, how many and how even. */
export const LayoutSection = ({ seed }: ILayoutSectionProps) => {
	const { settings, kind, pictureSize, isAll, uses, change } = useSettingsPanel();

	return (
		<Group
			title="Layout"
			isFolding={isAll}
			isOpenAtFirst
			summary={kind.variants?.find(({ value }) => value === variantOf(settings))?.label}
			keywords="style size seed variety"
		>
			<StyleField />

			{!isAll && kind.id === "weave" && variantOf(settings) === "own" && <DraftFields />}

			<MarkShapeField />

			<HeldNote of="layout" />

			<LayoutOwnFields />

			<SizeField />

			<SimpleOwnFields />

			<CountField />

			{!isAll && <SimpleKindSections />}

			{isAll && <SeedField hint={SEED_HINT} {...seed} />}

			<StrayField />

			<HeightField />

			<TwistField />

			<GapField />

			<ShadingField />

			{isAll && uses("center") && <CenterField />}

			<RepeatFields settings={settings} tile={pictureSize} onChange={change} />
		</Group>
	);
};

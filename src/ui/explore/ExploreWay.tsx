import { type TVariationWay, VARIATION_WAYS } from "#/doc/patterns/variations";

import {
	Menu,
	MenuGroupLabel,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuTrigger,
} from "../kit";

const ALL = "all";
const NAMES: Record<TVariationWay | typeof ALL, string> = {
	all: "A bit of all",
	colors: "Colors",
	layout: "Layout",
	mood: "Mood",
	kind: "Patterns",
};

interface IExploreWayProps {
	/** What the six on this wall differ in; a bit of all without one. */
	way: TVariationWay | undefined;
	onWay: (way: TVariationWay | undefined) => void;
}

/** What the patterns round the one in the middle differ from it in. */
export const ExploreWay = ({ way, onWay }: IExploreWayProps) => (
	<Menu>
		<MenuTrigger
			label={`The ones round it differ in: ${NAMES[way ?? ALL]}`}
			tooltip="What the ones round it differ in"
		>
			{NAMES[way ?? ALL]}
		</MenuTrigger>

		<MenuPopup side="top">
			<MenuGroupLabel>The ones round it differ in</MenuGroupLabel>

			<MenuRadioGroup
				value={way ?? ALL}
				onValueChange={(next) => onWay(VARIATION_WAYS.find((one) => one === next))}
			>
				<MenuRadioItem value={ALL} label={NAMES.all} />

				{VARIATION_WAYS.map((one) => (
					<MenuRadioItem key={one} value={one} label={NAMES[one]} />
				))}
			</MenuRadioGroup>
		</MenuPopup>
	</Menu>
);

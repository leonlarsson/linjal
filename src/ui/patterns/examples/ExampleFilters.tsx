import type { RefObject } from "react";

import { ALL_EXAMPLES, FAMILY_TABS, type ILookedFor } from "#/editor/examples/exampleList";
import { Button, Hint, LabeledSwitch, SearchField, Tabs } from "#/ui/kit";

import styles from "./ExampleFilters.module.css";

interface IExampleFiltersProps {
	lookedFor: ILookedFor;
	onChange: (patch: Partial<ILookedFor>) => void;
	/** How many are found, and of how many. */
	count: number;
	total: number;
	search: RefObject<HTMLInputElement | null>;
}

/** What to find examples by, in one row: a family, those that move, and a search. */
export const ExampleFilters = ({
	lookedFor: { family, isMovingOnly, query },
	onChange,
	count,
	total,
	search,
}: IExampleFiltersProps) => (
	<div className={styles.filters}>
		<div className={styles.families}>
			<Tabs value={family} tabs={FAMILY_TABS} onChange={(value) => onChange({ family: value })} />
		</div>

		<div className={styles.motions}>
			<LabeledSwitch
				label="Moving only"
				about="Every example is a still picture until it's played. These have a motion to play."
				checked={isMovingOnly}
				onChange={(value) => onChange({ isMovingOnly: value })}
			/>
		</div>

		<div className={styles.search}>
			<SearchField
				isBoxed
				label="Search the examples"
				placeholder="Name, kind or color"
				value={query}
				note={`${count} of ${total}`}
				inputRef={search}
				onChange={(value) => onChange({ query: value })}
			/>
		</div>
	</div>
);

/** In place of the examples where none is found, with the way back to all of them. */
export const NoExampleFound = ({ onChange }: Pick<IExampleFiltersProps, "onChange">) => (
	<div className={styles.none}>
		<Hint>No examples match.</Hint>

		<Button onClick={() => onChange(ALL_EXAMPLES)}>Show all examples</Button>
	</div>
);

import { CatchBoundary } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";

import { withKind } from "#/doc/patterns/kinds/changeKind";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { PATTERN_FAMILIES } from "#/doc/patterns/kinds/kindTypes";
import type { IPatternExample } from "#/editor/examples/patternExamples";
import { matchesFilter } from "#/lib/matchesFilter";
import { PictureTile, Tabs } from "#/ui/kit";

import { PatternExamples } from "../../examples/PatternExamples";
import { EmptyPicture, KindPicture } from "../KindPicture";
import { HeldNote } from "../PatternHolds";
import { Group, Searchable } from "../SettingsGroup";
import { familyNameOf, KIND_WORDS } from "../searchWords";
import { useSettingsPanel } from "../settingsPanel";

import styles from "../PatternSettings.module.css";

/** The kinds a search finds by their name or their family's, from every family; null for none. */
const kindsFor = (query: string) => {
	const words = query.trim().toLowerCase();
	const found = words
		? PATTERN_KINDS.filter((one) => matchesFilter(`${one.name} ${familyNameOf(one.family)}`, words))
		: [];

	return found.length > 0 ? found : null;
};

interface IKindSectionProps {
	/** What's searched for in the settings. */
	query: string;
	onPickExample: (example: IPatternExample) => void;
	/** What the panel's owner asks besides. */
	children?: ReactNode;
}

/** The kinds of pattern as pictures to pick from, and the examples of the one in hand. */
export const KindSection = ({ query, onPickExample, children }: IKindSectionProps) => {
	const { settings, base, kind, moves, isAll, change } = useSettingsPanel();
	const foundKindsShown = kindsFor(query);
	// Another family can be looked through, until the kind itself changes.
	const [shownFamily, setShownFamily] = useState(kind.family);

	useEffect(() => {
		setShownFamily(kind.family);
	}, [kind.family]);

	return (
		<Group
			title="Pattern"
			isFolding={isAll}
			isOpenAtFirst
			summary={kind.name}
			keywords="kind type shape tiling"
		>
			<Searchable words={KIND_WORDS}>
				<fieldset className={styles.kinds} aria-label="Pattern" data-tour="kinds">
					{!foundKindsShown && (
						<Tabs
							value={shownFamily}
							tabs={PATTERN_FAMILIES.map((one) => ({
								value: one.id,
								label: one.name,
								isMarked: one.id === kind.family && one.id !== shownFamily,
								markLabel: `${kind.name} is in ${one.name}`,
							}))}
							onChange={setShownFamily}
						/>
					)}

					<div className={styles.family}>
						<div className={styles.familyKinds}>
							{(foundKindsShown ?? PATTERN_KINDS.filter((one) => one.family === shownFamily)).map(
								(one) => (
									<PictureTile
										key={one.id}
										name={one.name}
										isPicked={one.id === settings.kind}
										onPick={() => change(withKind(settings, one.id))}
									>
										<CatchBoundary getResetKey={() => base} errorComponent={EmptyPicture}>
											<KindPicture kind={one.id} settings={base} />
										</CatchBoundary>
									</PictureTile>
								),
							)}
						</div>
					</div>
				</fieldset>
			</Searchable>

			<HeldNote of="kind" />

			<PatternExamples
				settings={base}
				motion={moves?.motion}
				onPick={onPickExample}
				onHold={moves?.onHold}
			/>

			{children}
		</Group>
	);
};

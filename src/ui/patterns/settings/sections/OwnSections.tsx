import { variantOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { SASHIKO_MOTIFS_GROUP } from "#/doc/patterns/sashiko/sashikoSettings";
import type { IOwnGroup, TOwnSetting } from "#/doc/patterns/settings/kinds";
import { ownGroupsOf, ownValueOf } from "#/doc/patterns/settings/ownSettings";
import { whyNoAngle } from "#/doc/patterns/settings/whyGreyed";
import { hasDraft } from "#/doc/patterns/weave/weaveDrafts";
import { WEAVE_AREAS_GROUP, WEAVE_STRIPES_GROUP } from "#/doc/patterns/weave/weaveSettings";
import { OwnedFields } from "#/ui/kit";

import { Motifs } from "../lists/SashikoMotifs";
import { isMirrorOf, WeaveAreas, WeaveStripes } from "../lists/WeaveLists";
import { Group } from "../SettingsGroup";
import { useSettingsPanel } from "../settingsPanel";
import { WeaveDraft } from "../WeaveDraft";

import { KindField, useOwnShown } from "./KindField";
import { AngleField, isPenned } from "./LayoutFields";

/** A weave's own structure, drawn crossing by crossing. */
export const DraftFields = () => {
	const { settings, kind, change } = useSettingsPanel();

	return (
		kind.id === "weave" && (
			<WeaveDraft
				style={{
					id: variantOf(settings),
					name: kind.variants?.find(({ value }) => value === variantOf(settings))?.label ?? "",
				}}
				settings={settings.weave}
				disabledReason={
					hasDraft(settings.variant)
						? undefined
						: "Cane and Hexagonal have a structure of their own."
				}
				onChange={(ownDraft) => change({ variant: "own", weave: { ...settings.weave, ownDraft } })}
			/>
		)
	);
};

/** What a folded group says: what's on in it, or else what it holds, so it needn't be opened to look. */
const wordsOfGroup = (settings: TPatternSettings, group: IOwnGroup, shown: TOwnSetting[]) => {
	const owners = shown.filter((one) => !one.ownerPath);

	return group.saysWhatIsOn
		? owners
				.filter((one) => ownValueOf(settings, one.path) !== 0)
				.map(({ name }) => name)
				.join(", ") || "None"
		: owners
				.map((one) => one.label ?? one.name)
				.filter((name) => name !== group.title)
				.join(", ");
};

/** The setting an angle is shown under, for a kind that leaves out what has nothing to do. */
const anglesOwnerIn = (settings: TPatternSettings) =>
	whyNoAngle(settings) ? null : isPenned(settings) ? "oneLine.nib" : "oneLine.coloring";

/** A group of settings only the kind in hand goes by. */
const OwnSection = ({ group }: { group: IOwnGroup }) => {
	const { settings, kind, keyOf, change } = useSettingsPanel();
	const isOwnShown = useOwnShown();
	const shown = group.settings.filter(isOwnShown);
	const anglesOwner = kind.leavesOutUnused ? anglesOwnerIn(settings) : null;

	return (
		<Group
			title={group.title}
			foldId={group.id}
			isFolding
			summary={wordsOfGroup(settings, group, shown)}
			keywords={group.keywords}
		>
			{group.id === "weave-structure" && <DraftFields />}

			{group.id === WEAVE_STRIPES_GROUP &&
				(["warp", "weft"] as const).map((way) => (
					<WeaveStripes
						key={way}
						way={way}
						settings={settings}
						keyOf={keyOf}
						mirror={group.settings
							.filter((one) => isMirrorOf(one.path, way))
							.map((one) => <KindField key={one.path} setting={one} />)}
						onChange={(weave) => change({ weave: { ...settings.weave, ...weave } })}
					/>
				))}

			{group.id === WEAVE_AREAS_GROUP && (
				<WeaveAreas
					settings={settings}
					keyOf={keyOf}
					onChange={(areas) => change({ weave: { ...settings.weave, areas } })}
				/>
			)}

			{group.settings
				.filter((one) => !one.ownerPath && isOwnShown(one) && group.id !== WEAVE_STRIPES_GROUP)
				.map((one) => {
					const owned = group.settings.filter(
						(other) => other.ownerPath === one.path && isOwnShown(other),
					);
					const hasAngle = one.path === anglesOwner;

					return owned.length === 0 && !hasAngle ? (
						<KindField key={one.path} setting={one} />
					) : (
						<OwnedFields
							key={one.path}
							name={one.name}
							namePrefix={one.name}
							owner={<KindField setting={one} />}
						>
							{owned.map((one) => (
								<KindField key={one.path} setting={one} />
							))}

							{hasAngle && <AngleField />}
						</OwnedFields>
					);
				})}

			{group.id === SASHIKO_MOTIFS_GROUP && (
				<Motifs
					settings={settings}
					keyOf={keyOf}
					onChange={(motifs) => change({ sashiko: { ...settings.sashiko, motifs } })}
				/>
			)}
		</Group>
	);
};

/** The groups that have anything to show just now. */
export const useOwnGroups = () => {
	const { kind } = useSettingsPanel();
	const isOwnShown = useOwnShown();

	return ownGroupsOf(kind.id)
		.map((group) => ({
			...group,
			settings: group.settings.filter((one) => !kind.layoutOwn?.includes(one.path)),
		}))
		.filter(({ settings }) => settings.length === 0 || settings.some(isOwnShown));
};

/** Every group of settings only the kind in hand goes by. */
export const OwnSections = () =>
	useOwnGroups().map((group) => <OwnSection key={group.id} group={group} />);

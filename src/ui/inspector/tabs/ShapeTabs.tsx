import { poseGroup, poseShape } from "#/doc/animation/pose";
import { wholeGroupOf } from "#/doc/groups";
import type { TDoc, TGroup } from "#/doc/schema";
import type { TShape } from "#/doc/schema/shape";
import { changeGroup, changeShapes } from "#/editor/animating/change";
import { motionsOn } from "#/editor/animating/readyMotions";
import { followOfRiders, ridersOf } from "#/editor/commands/follow";
import { renameGroup } from "#/editor/commands/groups";
import { renameShape } from "#/editor/commands/hiding";
import { textAndLineOf, textsOnLine } from "#/editor/commands/text";
import { editedShape, type ISelection, selectedShapes } from "#/editor/store/store";

import { EffectsSection } from "../EffectsSection";
import type { IOwner } from "../PanelHeader";
import { StampsSection } from "../StampsSection";
import { DotsSection, FillSection, GlowSection, StrokeSection } from "../StyleSections";
import { PatternInside } from "../sections/DocumentSections";
import { FacetsSection } from "../sections/FacetsSection";
import {
	ContentsSection,
	GroupLookSection,
	GroupSection,
	PatternSection,
} from "../sections/GroupSections";
import { LightSection } from "../sections/LightSection";
import {
	FollowSection,
	ReadyMotionsSection,
	TrailSectionOfSelection,
} from "../sections/MotionSections";
import { SelectionSection } from "../sections/SelectionSection";
import {
	AppearanceSection,
	LinkSection,
	lookTargetOf,
	PixelsSection,
} from "../sections/ShapeSections";
import { SymmetrySection } from "../sections/SymmetrySection";
import { CarriedTextSection, TextAndLineSection, TextSection } from "../sections/TextSections";
import { TransformSection } from "../sections/TransformSection";

import type { IPanelTab } from "./tabTypes";

interface ISelected {
	doc: TDoc;
	selection: ISelection;
	enteredGroupId: string | null;
	time: number;
}

/** What's selected, sorted out: shapes, a group as a whole, or a shape whose points are edited. */
export const selectedIn = ({ doc, selection, enteredGroupId, time }: ISelected) => {
	const editing = editedShape({ doc, selection });
	const shapes = editing ? [editing] : selectedShapes({ doc, selection });
	const [first] = shapes;

	if (!first) {
		return null;
	}

	// A group stepped into, with everything in it selected, is shown as those shapes.
	const whole = editing ? undefined : wholeGroupOf(doc, shapes);

	return {
		doc,
		selection,
		time,
		editing,
		shapes,
		first,
		shapeIds: shapes.map(({ id }) => id),
		/** The first, as its keyframes have it at the playhead. */
		shown: poseShape(doc, first, time, false),
		only: shapes.length === 1 ? first : undefined,
		group: whole?.id === enteredGroupId ? undefined : whole,
		inside: whole?.id === enteredGroupId ? whole?.name : undefined,
		isOnPath: !!followOfRiders(ridersOf({ doc, selection, enteredGroupId })),
	};
};

type TSelected = NonNullable<ReturnType<typeof selectedIn>>;

const kindOf = ({ editing, group, only, shapes }: TSelected): Pick<IOwner, "kind" | "icon"> => {
	if (editing) {
		return { kind: "Editing", icon: "edit" };
	}

	if (group) {
		return { kind: "Group", icon: "folder" };
	}

	if (only?.pixels) {
		return { kind: "Picture", icon: "grid" };
	}

	return shapes.every(({ text }) => text)
		? { kind: only ? "Text" : "Texts", icon: "text" }
		: { kind: only ? "Shape" : "Shapes", icon: "shapes" };
};

/** The name several shapes share, numbers aside: what renaming them starts from. */
const sharedNameOf = (shapes: TShape[]) => {
	const names = new Set(shapes.map(({ name }) => name.replace(/ \d+$/, "")));

	return names.size === 1 ? [...names][0] : "";
};

/** What's selected as the panel's header names it, and renames it. */
export const ownerOfSelected = (selected: TSelected): IOwner => {
	const { group, only, first, shapes, inside } = selected;

	return {
		...kindOf(selected),
		inside,
		name: group?.name ?? only?.name ?? `${shapes.length} selected`,
		renameFrom: group || only ? undefined : sharedNameOf(shapes),
		onRename: (name) => {
			if (name.trim() === "") {
				return;
			}

			if (group) {
				renameGroup(group.id, name);
			} else {
				renameShape(first.id, name);
			}
		},
	};
};

const ShapeTab = ({ doc, selection, editing, shapes, shapeIds, shown, only, group }: TSelected) => {
	const texts = only && !editing ? textsOnLine(doc, only.id) : [];

	return (
		<>
			{editing && (
				<SelectionSection shape={editing} shown={shown} selection={selection} doc={doc} />
			)}

			{only?.pixels && <PixelsSection shape={only} />}

			{only?.text && <TextSection shape={only} shown={shown} />}

			{!editing && textAndLineOf(shapes) && <TextAndLineSection />}

			{texts.length > 0 && <CarriedTextSection texts={texts} />}

			{group ? (
				<>
					<GroupSection group={group} />

					{group.pattern && <PatternSection group={group} />}

					<ContentsSection group={group} count={shapes.length} />
				</>
			) : (
				<>
					<TransformSection shown={shown} shapeIds={shapeIds} doc={doc} />

					<LinkSection shapes={shapes} />
				</>
			)}
		</>
	);
};

const StyleTab = ({ doc, shapeIds, shown, group }: TSelected) => {
	if (group) {
		return <GroupLookSection group={group} />;
	}

	const target = lookTargetOf(shown, shapeIds, doc.palette);
	const props = { shown, shapeIds, doc };

	return (
		<>
			<StrokeSection target={target} />

			<StampsSection target={target} />

			<FillSection target={target} after={<PatternInside />} />

			<FacetsSection {...props} />

			<LightSection {...props} />

			<AppearanceSection {...props} />

			<GlowSection target={target} />

			<DotsSection target={target} />
		</>
	);
};

const MotionTab = () => (
	<>
		<ReadyMotionsSection />

		<FollowSection />

		<TrailSectionOfSelection />
	</>
);

const GroupEffects = ({ doc, group, time }: { doc: TDoc; group: TGroup; time: number }) => (
	<EffectsSection
		id="group-effects"
		effects={poseGroup(doc, group, time).effects}
		ownerIds={[group.id]}
		isForGroup
		onChange={(recipe, coalesce) =>
			changeGroup(group.id, (draft) => recipe(draft.effects), coalesce && `group-${coalesce}`)
		}
	/>
);

const EffectsTab = ({ doc, time, shapeIds, first, shown, group }: TSelected) =>
	group ? (
		<GroupEffects doc={doc} group={group} time={time} />
	) : (
		<>
			<EffectsSection
				effects={shown.effects}
				ownerIds={shapeIds}
				isUndashed={first.stroke.dashLength === 0}
				onChange={(recipe, coalesce) =>
					// Edited on the first shape and copied to the rest of the selection as they are.
					changeShapes(shapeIds, (draft) => recipe(draft.effects), coalesce)
				}
			/>

			<SymmetrySection shown={shown} shapeIds={shapeIds} doc={doc} />
		</>
	);

/** What's said on a tab that holds something set. */
const marksOf = ({ doc, selection, editing, group, first, isOnPath }: TSelected) => {
	const isMoving = motionsOn({ doc, selection }, "selection").motions.length > 0;
	const hasEffects = (group ?? first).effects.length > 0;
	const isMirrored = !group && first.symmetry.kind !== "none";

	return {
		motion: editing
			? undefined
			: isMoving
				? "Has a ready-made motion"
				: isOnPath
					? "On a motion path"
					: undefined,
		effects: hasEffects || isMirrored ? "Has effects" : undefined,
	};
};

/** The tabs of what's selected: one for each kind of work done on a shape. */
export const shapeTabsOf = (selected: TSelected): IPanelTab[] => {
	const { editing, group } = selected;
	const marks = marksOf(selected);

	return [
		{
			value: "shape",
			// What the thing is: a group's own settings aren't a shape's.
			label: group ? "Group" : "Shape",
			icon: kindOf(selected).icon,
			about: "Where it is, its size and turn",
			content: <ShapeTab {...selected} />,
		},
		{
			value: "style",
			label: "Style",
			icon: "droplet",
			about: "Its fill, stroke and glow",
			content: <StyleTab {...selected} />,
		},
		{
			value: "motion",
			label: "Motion",
			icon: "waves",
			about: "Ready-made motions and paths to move along",
			mark: marks.motion,
			disabledReason: editing ? "Leave point editing first" : undefined,
			content: editing ? null : <MotionTab />,
		},
		{
			value: "effects",
			label: "Effects",
			icon: "wand",
			about: "Effects that loop, and symmetry",
			mark: marks.effects,
			content: <EffectsTab {...selected} />,
		},
	];
};

import { poseGroup } from "#/doc/animation/pose";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import type { TGroup } from "#/doc/schema";
import { changeAnimated, changeGroup } from "#/editor/animating/change";
import { selectInside } from "#/editor/commands/groups";
import { editPattern, shufflePattern } from "#/editor/commands/patterns";
import { useEditor } from "#/editor/store/store";
import {
	Button,
	Field,
	NumberField,
	Section,
	SelectField,
	SliderField,
	VectorField,
} from "#/ui/kit";

import { BLENDS } from "../blends";
import { KeyButton } from "../KeyButton";

import { useScaleLink } from "./TransformSection";

import styles from "../Inspector.module.css";

const useGroupNow = (group: TGroup) => {
	const animation = useEditor((s) => s.doc.animation);
	const time = useEditor((s) => s.time);

	return poseGroup({ animation }, group, time);
};

/** How a group shows as one thing: how much of it, and how it blends. */
export const GroupLookSection = ({ group }: { group: TGroup }) => {
	const { opacity } = useGroupNow(group);

	return (
		<Section title="Appearance" id="group-look">
			<SliderField
				label="Opacity"
				hint="Fades the group as one: its shapes don't show through each other."
				value={Math.round(opacity * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				action={<KeyButton shapeIds={[group.id]} property={["opacity"]} name="group opacity" />}
				onChange={(value) => changeAnimated([group.id], "opacity", value / 100)}
			/>

			<SelectField
				label="Blend"
				hint="How the group as a whole mixes with what's under it."
				value={group.blend}
				options={BLENDS}
				onChange={(blend) =>
					changeGroup(group.id, (draft) => {
						draft.blend = blend;
					})
				}
			/>
		</Section>
	);
};

/**
 * What's in a group, and the way to its shapes' own settings: the panel shows a group's settings alone.
 * So this steps into it with every shape selected, to style them together.
 */
export const ContentsSection = ({ group, count }: { group: TGroup; count: number }) => (
	<Section title="Contents" id="group-contents">
		<Field
			label={`${count} ${count === 1 ? "shape" : "shapes"}`}
			hint="A group's own settings are shown here. To change the stroke, fill or effects of the shapes inside, select them: this button, a double click on the group, or their rows in the layers."
		>
			<Button size="sm" onClick={() => selectInside(group.id)}>
				Select shapes inside
			</Button>
		</Field>
	</Section>
);

/** A generated pattern's group: its settings are kept, so it can be made again. */
export const PatternSection = ({ group }: { group: TGroup }) => (
	<Section title="Pattern" id="group-pattern">
		<Field
			label={PATTERN_KINDS.find((kind) => kind.id === group.pattern?.kind)?.name ?? "Pattern"}
			hint="This group was generated from settings, and can be made again from other ones or thrown again. Making it again replaces the shapes in it, so changes made to them by hand are lost; ungroup it to keep them for good."
		>
			<div className={styles.stack}>
				<Button size="sm" block onClick={() => editPattern(group.id)}>
					Change pattern…
				</Button>

				<Button size="sm" icon="dice" block onClick={() => shufflePattern(group.id)}>
					Shuffle
				</Button>
			</div>
		</Field>
	</Section>
);

/** Where a group is as one thing: moved, turned and resized around its middle. */
export const GroupSection = ({ group }: { group: TGroup }) => {
	const scaleLink = useScaleLink();
	const { x, y, rotation, scaleX, scaleY } = useGroupNow(group).transform;

	return (
		<Section title="Transform" id="group-transform">
			<VectorField
				label="Position"
				hint="How far the whole group is moved from where its shapes are. Set keyframes to animate it."
				value={[Math.round(x * 100) / 100, Math.round(y * 100) / 100]}
				step={1}
				action={
					<KeyButton
						shapeIds={[group.id]}
						property={["transform.x", "transform.y"]}
						name="group position"
					/>
				}
				onChange={([nextX, nextY]) => {
					if (nextX !== x) {
						changeAnimated([group.id], "transform.x", nextX);
					}

					if (nextY !== y) {
						changeAnimated([group.id], "transform.y", nextY);
					}
				}}
			/>

			<NumberField
				label="Rotation"
				hint="Turns the whole group around its middle."
				value={Math.round(rotation * 100) / 100}
				step={1}
				suffix="°"
				action={
					<KeyButton
						shapeIds={[group.id]}
						property={["transform.rotation"]}
						name="group rotation"
					/>
				}
				onChange={(value) => changeAnimated([group.id], "transform.rotation", value)}
			/>

			<VectorField
				label="Scale"
				labels={["W", "H"]}
				hint="Resizes the whole group around its middle."
				value={[Math.round(scaleX * 1000) / 10, Math.round(scaleY * 1000) / 10]}
				step={1}
				suffix="%"
				link={scaleLink}
				action={
					<KeyButton
						shapeIds={[group.id]}
						property={["transform.scaleX", "transform.scaleY"]}
						name="group scale"
					/>
				}
				onChange={([nextX, nextY]) => {
					if (nextX / 100 !== scaleX) {
						changeAnimated([group.id], "transform.scaleX", nextX / 100);
					}

					if (nextY / 100 !== scaleY) {
						changeAnimated([group.id], "transform.scaleY", nextY / 100);
					}
				}}
			/>
		</Section>
	);
};

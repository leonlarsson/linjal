import { membersOf } from "#/doc/groups";
import type { TDoc } from "#/doc/schema";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { useEditor } from "#/editor/store/store";
import { pickShape } from "#/editor/tools/select";

import {
	IconButton,
	More,
	NumberField,
	OwnedFields,
	PickField,
	Section,
	SegmentedField,
	SliderField,
	SwitchField,
} from "../kit";

import { type ILookTarget, keyButton, TrimField } from "./StyleSections";

const PICK_STATUS = "Click the shape to stamp along the line · Esc: cancel";

/** Whether `id` is a shape or a group of the document. */
const isInDoc = (doc: TDoc, id: string) =>
	id !== "" &&
	(doc.shapes.some((shape) => shape.id === id) || doc.groups.some((group) => group.id === id));

/** The shapes a group or a shape stands for, by id: what's pointed out while choosing it. */
const shapeIdsOf = (doc: TDoc, id: string) =>
	doc.groups.some((group) => group.id === id) ? membersOf(doc, id).map((shape) => shape.id) : [id];

/**
 * Copies of another shape set along this one's lines (`TStamps`, drawn by `stampsOf()` in the
 * display list). Stamps take the stroke's place: switching them on turns the stroke off once a
 * shape is chosen, and switching them off turns it back on, so the line never goes missing.
 */
export const StampsSection = ({ target }: { target: ILookTarget }) => {
	const doc = useEditor((s) => s.doc);
	const { stamps } = target.look;
	const hasSource = isInDoc(doc, stamps.sourceId);
	const isOn = stamps.enabled;
	const isReady = isOn && hasSource;
	// What can't be stamped along these lines: themselves, or a group they're in.
	const refuses = (id: string, shapeIds: string[]) =>
		target.shapeIds.includes(id) || shapeIds.some((shapeId) => target.shapeIds.includes(shapeId));
	const choose = (sourceId: string) => {
		// Each choice is a step of its own.
		useEditor.getState().endCoalescing();
		target.change((look) => {
			const isFirst = !isInDoc(useEditor.getState().doc, look.stamps.sourceId);
			look.stamps.sourceId = sourceId;
			look.stamps.enabled = true;

			if (isFirst) {
				look.stroke.enabled = false;
			}
		}, "stamps-source");
	};
	const options = [
		...doc.groups.map((group) => ({ value: group.id, label: group.name })),
		...doc.shapes.map((shape) => ({ value: shape.id, label: shape.name })),
	]
		.filter((option) => !refuses(option.value, shapeIdsOf(doc, option.value)))
		.reverse();
	const change = (recipe: (stamps: ILookTarget["look"]["stamps"]) => void, coalesce: string) =>
		target.change((look) => recipe(look.stamps), `stamps-${coalesce}`);

	return (
		<Section
			title="Stamps"
			id={`${target.idPrefix}-stamps`}
			toggle={{
				checked: isOn,
				onChange: (enabled) =>
					target.change((look) => {
						look.stamps.enabled = enabled;

						if (enabled && isInDoc(useEditor.getState().doc, look.stamps.sourceId)) {
							look.stroke.enabled = false;
						} else if (!enabled) {
							look.stroke.enabled = true;
						}
					}, "stamps-enabled"),
			}}
		>
			<PickField
				label="Shape"
				hint="The shape or group copied along the line, as it looks now: change or animate it and every copy follows, or hide it to show only the copies."
				value={hasSource ? stamps.sourceId : null}
				placeholder={stamps.sourceId !== "" ? "Shape deleted" : "Choose a shape"}
				options={options}
				disabled={!isOn}
				onChange={choose}
				onHighlight={(id) => setOverlay({ pointedIds: id ? shapeIdsOf(doc, id) : [] })}
				action={
					<IconButton
						size="sm"
						icon="target"
						label="Pick on canvas"
						about="Then click the shape to stamp along the line."
						disabled={!isOn}
						onClick={() => pickShape(PICK_STATUS, refuses, choose)}
					/>
				}
			/>

			<OwnedFields
				name="Spread"
				keywords="spacing count"
				owner={
					<SegmentedField
						label="Spread"
						hint="A distance apart, or a number of them along each line."
						value={stamps.spread}
						disabled={!isReady}
						options={[
							{ value: "bySpacing", label: "Spacing" },
							{ value: "byCount", label: "Count" },
						]}
						onChange={(spread) =>
							change((draft) => {
								draft.spread = spread;
							}, "spread")
						}
					/>
				}
			>
				{stamps.spread === "bySpacing" ? (
					<NumberField
						label="Spacing"
						hint="From one to the next along the line, rounded round a closed line so they meet evenly."
						value={stamps.spacing}
						min={1}
						max={10000}
						step={1}
						suffix="px"
						disabled={!isReady}
						action={keyButton(target, "stamps.spacing", "stamp spacing")}
						onChange={(spacing) => target.set("stamps.spacing", spacing)}
					/>
				) : (
					<NumberField
						label="Count"
						hint="How many along each line, with one at each end of an open line."
						value={stamps.count}
						min={1}
						max={500}
						step={1}
						disabled={!isReady}
						action={keyButton(target, "stamps.count", "stamp count")}
						onChange={(count) => target.set("stamps.count", Math.round(count))}
					/>
				)}
			</OwnedFields>

			<SliderField
				label="Size"
				value={Math.round(stamps.size * 100)}
				min={5}
				max={300}
				step={1}
				suffix="%"
				disabled={!isReady}
				action={keyButton(target, "stamps.size", "stamp size")}
				onChange={(size) => target.set("stamps.size", Math.max(size, 1) / 100)}
			/>

			<SwitchField
				label="Turn with line"
				hint="Each copy turns to the line's direction instead of keeping the shape's own way up."
				checked={stamps.turnsWithLine}
				disabled={!isReady}
				onChange={(turnsWithLine) =>
					change((draft) => {
						draft.turnsWithLine = turnsWithLine;
					}, "turns")
				}
			/>

			<NumberField
				label="Flow"
				hint="How many times the copies travel the whole line in one loop; negative sends them back."
				value={stamps.flowLaps}
				min={-16}
				max={16}
				step={1}
				disabled={!isReady}
				onChange={(flowLaps) =>
					change((draft) => {
						draft.flowLaps = Math.round(flowLaps);
					}, "flow")
				}
			/>

			<TrimField
				target={target}
				hint="Only the stamps between the start and the end of the line are drawn, as shares of its length."
				disabled={!isReady}
			/>

			<More id={`${target.idPrefix}-stamps-more`}>
				<NumberField
					label="Offset"
					hint="How far to the side of the line they sit: positive is to the right of its direction."
					value={stamps.offset}
					min={-10000}
					max={10000}
					step={1}
					suffix="px"
					disabled={!isReady}
					action={keyButton(target, "stamps.offset", "stamp offset")}
					onChange={(offset) => target.set("stamps.offset", offset)}
				/>

				<NumberField
					label="Turn"
					hint="How far every copy is turned, on top of the line's direction when it turns with it."
					value={stamps.turn}
					min={-360}
					max={360}
					step={1}
					suffix="°"
					disabled={!isReady}
					action={keyButton(target, "stamps.turn", "stamp turn")}
					onChange={(turn) => target.set("stamps.turn", turn)}
				/>

				<NumberField
					label="Scatter"
					hint="How far each may stray to either side of the line, at random."
					value={stamps.scatter}
					min={0}
					max={10000}
					step={1}
					suffix="px"
					disabled={!isReady}
					action={keyButton(target, "stamps.scatter", "stamp scatter")}
					onChange={(scatter) => target.set("stamps.scatter", scatter)}
				/>

				<SliderField
					label="Size variation"
					hint="How much smaller each may be, at random."
					value={Math.round(stamps.sizeVariation * 100)}
					min={0}
					max={100}
					step={1}
					suffix="%"
					disabled={!isReady}
					action={keyButton(target, "stamps.sizeVariation", "stamp size variation")}
					onChange={(value) => target.set("stamps.sizeVariation", value / 100)}
				/>

				<SliderField
					label="Turn variation"
					hint="How far each may turn either way, at random."
					value={stamps.turnVariation}
					min={0}
					max={180}
					step={1}
					suffix="°"
					disabled={!isReady}
					action={keyButton(target, "stamps.turnVariation", "stamp turn variation")}
					onChange={(turnVariation) => target.set("stamps.turnVariation", turnVariation)}
				/>

				<NumberField
					label="Seed"
					hint="Any number. Another one varies the stamps another way."
					value={stamps.seed}
					min={0}
					max={1_000_000}
					step={1}
					disabled={!isReady}
					action={
						<IconButton
							size="sm"
							icon="dice"
							label="New throw"
							disabled={!isReady}
							onClick={() => {
								// Each throw is a step of its own.
								useEditor.getState().endCoalescing();
								change((draft) => {
									draft.seed = Math.floor(Math.random() * 1_000_000);
								}, "throw");
							}}
						/>
					}
					onChange={(seed) =>
						change((draft) => {
							draft.seed = Math.round(seed);
						}, "seed")
					}
				/>
			</More>
		</Section>
	);
};

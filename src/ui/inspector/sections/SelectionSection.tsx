import { pointProperty, surfaceProperty } from "#/doc/animation/animatable";
import { isStraightEdge } from "#/doc/geometry/bezier";
import { cornerRadiusOf } from "#/doc/geometry/corners";
import { isPointSmooth } from "#/doc/geometry/network";
import { topologyOf } from "#/doc/geometry/topology";
import type { TDoc } from "#/doc/schema";
import type { TShape } from "#/doc/schema/shape";
import { changeAnimated } from "#/editor/animating/change";
import {
	connectSelection,
	curveSelection,
	dissolveSelection,
	fanSelection,
	fillSelectedSurfaces,
	markSelectionAsDots,
	shadeSelectionAsFacets,
	smoothSelection,
	subdivideSelection,
	weldSelection,
} from "#/editor/commands/editingPoints";
import { keyPoints } from "#/editor/commands/keyframes";
import { selectAllSurfaces } from "#/editor/commands/selecting";
import type { ISelection } from "#/editor/store/store";
import { pointsOfSelection } from "#/editor/tools/edit";
import { editShape } from "#/editor/tools/shared";
import {
	Button,
	ColorField,
	Field,
	Hint,
	IconButton,
	IconButtonGroup,
	NumberField,
	Section,
	SliderField,
	SwitchField,
	VectorField,
} from "#/ui/kit";

import { Actions } from "../Actions";
import { KeyButton } from "../KeyButton";
import { PaintField } from "../PaintField";

import styles from "../Inspector.module.css";

// ---------------------------------------------------------------- points, edges and surfaces

interface ISelectionSectionProps {
	shape: TShape;
	shown: TShape;
	selection: ISelection;
	doc: TDoc;
}

export const SelectionSection = ({ shape, shown, selection, doc }: ISelectionSectionProps) => {
	const { pointIds, edgeIds, surfaceKeys } = selection;
	const nothing = pointIds.length + edgeIds.length + surfaceKeys.length === 0;
	const point = pointIds.length === 1 ? shown.points.find((one) => one.id === pointIds[0]) : null;
	const points = shape.points.filter((one) => pointIds.includes(one.id));
	const edges = shape.edges.filter((edge) => edgeIds.includes(edge.id));
	const taken = pointsOfSelection(shape, selection);
	const firstEdge = edges[0];
	const firstFill = surfaceKeys[0] ? (shown.surfaces[surfaceKeys[0]] ?? null) : null;
	const changeEdges = (recipe: (edge: TShape["edges"][number]) => void, control: string) =>
		editShape(
			shape.id,
			(draft) => {
				for (const edge of draft.edges) {
					if (edgeIds.includes(edge.id)) {
						recipe(edge);
					}
				}
			},
			{ coalesce: `edges-${control}` },
		);

	return (
		<Section title="Selection" icon="edit" id="edit-selection">
			{nothing && <Hint>Nothing selected. Click a point, edge or surface.</Hint>}

			{pointIds.length > 0 && (
				<>
					<div className={styles.count}>
						{pointIds.length} point{pointIds.length === 1 ? "" : "s"}
					</div>

					{point && (
						<VectorField
							label="Position"
							value={[point.x, point.y]}
							step={1}
							action={
								<KeyButton
									shapeIds={[shape.id]}
									property={pointProperty(point.id)}
									name="point position"
								/>
							}
							onChange={(value) => changeAnimated([shape.id], pointProperty(point.id), value)}
						/>
					)}

					<NumberField
						label="Corner radius"
						value={points[0] ? cornerRadiusOf(shape, points[0]) : 0}
						min={0}
						max={10000}
						step={1}
						hint="Rounds the selected corners. Also set by dragging the ring inside a corner."
						onChange={(radius) =>
							editShape(
								shape.id,
								(draft) => {
									for (const one of draft.points) {
										if (pointIds.includes(one.id)) {
											one.cornerRadius = radius;
										}
									}
								},
								{ coalesce: "point-corner-radius" },
							)
						}
					/>

					<SwitchField
						label="Dot"
						checked={points.length > 0 && points.every((one) => one.isDot)}
						hint="Used when the shape's dots are placed on marked points."
						onChange={markSelectionAsDots}
					/>
				</>
			)}

			{taken.size > 0 && (
				<Field label="Points">
					<IconButtonGroup>
						<IconButton
							icon="smooth"
							label="Smooth"
							about="Curves the line through the selected points."
							isActive={[...taken].every((id) => isPointSmooth(shape, id))}
							onClick={() => smoothSelection(true)}
						/>

						<IconButton icon="corner" label="Corner" onClick={() => smoothSelection(false)} />

						<IconButton
							icon="link"
							label="Connect points"
							about="Joins two selected points with a line."
							shortcut="F"
							disabled={pointIds.length !== 2}
							onClick={connectSelection}
						/>

						<IconButton icon="merge" label="Weld points" shortcut="W" onClick={weldSelection} />
					</IconButtonGroup>
				</Field>
			)}

			{taken.size > 0 && (
				<Field label="">
					<IconButtonGroup>
						<IconButton
							icon="minus"
							label="Dissolve points"
							about="Removes the points but keeps the line."
							shortcut="X"
							disabled={pointIds.length === 0}
							onClick={dissolveSelection}
						/>

						<IconButton
							icon="scissors"
							label="Subdivide"
							about="Adds a point in the middle of each selected edge."
							shortcut="U"
							onClick={subdivideSelection}
						/>

						<IconButton icon="keyframe" label="Keyframe all points" onClick={keyPoints} />
					</IconButtonGroup>
				</Field>
			)}

			{firstEdge && (
				<>
					<div className={styles.count}>
						{edges.length} edge{edges.length === 1 ? "" : "s"}
					</div>

					<Field label="Line">
						<IconButtonGroup>
							<IconButton
								icon="line"
								label="Straight"
								isActive={edges.every(isStraightEdge)}
								onClick={() => curveSelection(false)}
							/>

							<IconButton
								icon="spline"
								label="Curved"
								isActive={edges.every((edge) => !isStraightEdge(edge))}
								onClick={() => curveSelection(true)}
							/>
						</IconButtonGroup>
					</Field>

					<SwitchField
						label="Custom color"
						checked={firstEdge.color !== null}
						onChange={(own) =>
							changeEdges((edge) => {
								edge.color = own ? "#ffffff" : null;
							}, "own-color")
						}
					/>

					{firstEdge.color !== null && (
						<ColorField
							label="Edge color"
							value={firstEdge.color}
							swatches={doc.palette}
							onChange={(color) =>
								changeEdges((edge) => {
									edge.color = color;
								}, "color")
							}
						/>
					)}

					<SwitchField
						label="Custom width"
						checked={firstEdge.width !== null}
						onChange={(own) =>
							changeEdges((edge) => {
								edge.width = own ? shape.stroke.width : null;
							}, "own-width")
						}
					/>

					{firstEdge.width !== null && (
						<SliderField
							label="Edge width"
							value={firstEdge.width}
							min={0}
							max={40}
							step={0.25}
							onChange={(width) =>
								changeEdges((edge) => {
									edge.width = width;
								}, "width")
							}
						/>
					)}

					<SwitchField
						label="Hidden"
						checked={firstEdge.isHidden}
						hint="Hidden edges aren't drawn but still close surfaces."
						onChange={(isHidden) =>
							changeEdges((edge) => {
								edge.isHidden = isHidden;
							}, "hidden")
						}
					/>
				</>
			)}

			{surfaceKeys.length > 0 && (
				<>
					<div className={styles.count}>
						{surfaceKeys.length} surface{surfaceKeys.length === 1 ? "" : "s"}
					</div>

					<PaintField
						label="Fill"
						value={firstFill}
						swatches={doc.palette}
						action={
							firstFill ? (
								<KeyButton
									shapeIds={[shape.id]}
									property={surfaceKeys.map(surfaceProperty)}
									name="fill"
								/>
							) : undefined
						}
						onChange={(paint) => fillSelectedSurfaces(paint, "surface-fill")}
					/>

					<Actions>
						<Button size="sm" icon="triangle" onClick={fanSelection}>
							Triangulate
						</Button>

						<Button size="sm" icon="wand" onClick={() => shadeSelectionAsFacets()}>
							Shade facets
						</Button>
					</Actions>
				</>
			)}

			{nothing && topologyOf(shape).surfaces.length > 0 && (
				<Field label="">
					<Button size="sm" variant="ghost" onClick={selectAllSurfaces}>
						Select all surfaces
					</Button>
				</Field>
			)}
		</Section>
	);
};

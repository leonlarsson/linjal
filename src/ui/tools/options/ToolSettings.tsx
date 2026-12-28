import { shadeSelectionAsFacets } from "#/editor/commands/editingPoints";
import { type TToolId, useEditor } from "#/editor/store/store";
import { ArtboardOptions } from "#/ui/inspector/ArtboardSettings";
import { Button, InlineNumber, LabeledSwitch } from "#/ui/kit";

import { EditOptions } from "./EditOptions";
import { GradientSettings } from "./GradientSettings";
import { SelectOptions } from "./SelectOptions";

export const ToolSettings = ({ tool }: { tool: TToolId }) => {
	const options = useEditor((s) => s.toolOptions);
	const set = useEditor((s) => s.setToolOptions);

	switch (tool) {
		case "select":
			return <SelectOptions />;
		case "edit":
			return <EditOptions />;
		case "pencil":
			return (
				<InlineNumber
					label="Smoothing"
					value={Math.round(options.pencilSmoothing * 100)}
					min={0}
					max={100}
					step={5}
					suffix="%"
					width={128}
					onChange={(value) => set({ pencilSmoothing: value / 100 })}
				/>
			);
		case "dot":
			return (
				<InlineNumber
					label="Spacing"
					value={options.dotSpacing}
					min={2}
					max={256}
					width={112}
					onChange={(dotSpacing) => set({ dotSpacing })}
				/>
			);
		case "polygon":
			return (
				<>
					<InlineNumber
						label="Corners"
						value={options.polygonCornerCount}
						min={3}
						max={64}
						width={104}
						onChange={(count) => set({ polygonCornerCount: Math.round(count) })}
					/>

					<LabeledSwitch
						label="Spokes"
						checked={options.hasSpokes}
						onChange={(hasSpokes) => set({ hasSpokes })}
					/>
				</>
			);
		case "star":
			return (
				<>
					<InlineNumber
						label="Points"
						value={options.starCornerCount}
						min={3}
						max={64}
						width={96}
						onChange={(count) => set({ starCornerCount: Math.round(count) })}
					/>

					<InlineNumber
						label="Inner"
						value={Math.round(options.starInnerRadiusShare * 100)}
						min={5}
						max={95}
						suffix="%"
						width={100}
						onChange={(value) => set({ starInnerRadiusShare: value / 100 })}
					/>

					<LabeledSwitch
						label="Spokes"
						checked={options.hasSpokes}
						onChange={(hasSpokes) => set({ hasSpokes })}
					/>
				</>
			);
		case "grid":
			return (
				<>
					<InlineNumber
						label="Columns"
						value={options.gridColumnCount}
						min={1}
						max={64}
						width={112}
						onChange={(count) => set({ gridColumnCount: Math.round(count) })}
					/>

					<InlineNumber
						label="Rows"
						value={options.gridRowCount}
						min={1}
						max={64}
						width={92}
						onChange={(count) => set({ gridRowCount: Math.round(count) })}
					/>

					<LabeledSwitch
						label="Diagonals"
						checked={options.gridHasDiagonals}
						onChange={(gridHasDiagonals) => set({ gridHasDiagonals })}
					/>
				</>
			);
		case "bucket":
			return (
				<>
					<InlineNumber
						label="Light angle"
						value={options.facetLightAngle}
						min={-180}
						max={180}
						step={5}
						suffix="°"
						width={132}
						onChange={(facetLightAngle) => set({ facetLightAngle })}
					/>

					<InlineNumber
						label="Contrast"
						value={Math.round(options.facetContrast * 100)}
						min={0}
						max={100}
						suffix="%"
						width={118}
						onChange={(value) => set({ facetContrast: value / 100 })}
					/>

					<Button variant="ghost" icon="wand" onClick={() => shadeSelectionAsFacets()}>
						Shade facets
					</Button>
				</>
			);
		case "artboard":
			return <ArtboardOptions />;
		case "gradient":
			return <GradientSettings />;
		default:
			return null;
	}
};

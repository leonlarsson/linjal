import { writePath } from "#/doc/animation/animatable";
import type { TDoc } from "#/doc/schema";
import { useEditor } from "#/editor/store/store";

import { StampsSection } from "../StampsSection";
import type { ILook, ILookTarget } from "../StyleSections";
import { DotsSection, FillSection, GlowSection, StrokeSection } from "../StyleSections";
import { ArtboardSection, BackgroundSection, PaletteSection } from "../sections/DocumentSections";

import type { IScopeTabs } from "./tabTypes";

/** The brush as something the style sections work on, as they do on a shape. */
const brushTarget = (look: ILook, swatches: string[]): ILookTarget => {
	const change = (recipe: (brush: ILook) => void) => {
		const { brush, setBrush } = useEditor.getState();
		const next = structuredClone(brush);
		recipe(next);
		setBrush(next);
	};

	return {
		look,
		change,
		clearAnimatable: () => {},
		set: (property, value) => change((brush) => writePath(brush, property, value)),
		shapeIds: [],
		swatches,
		idPrefix: "brush",
	};
};

/** How the next shapes drawn will look. */
const BrushTab = ({ swatches }: { swatches: string[] }) => {
	const target = brushTarget(
		useEditor((s) => s.brush),
		swatches,
	);

	return (
		<>
			<StrokeSection target={target} />

			<StampsSection target={target} />

			<FillSection target={target} />

			<GlowSection target={target} />

			<DotsSection target={target} />
		</>
	);
};

/** The settings of the whole document, and of what the next shapes are drawn with. */
export const documentScopesOf = (doc: TDoc): IScopeTabs[] => [
	{
		id: "whole",
		owner: { kind: "Document", name: doc.name, icon: "file" },
		tabs: [
			{
				value: "artboard",
				label: "Artboard",
				icon: "artboard",
				about: "The size of the whole drawing",
				content: <ArtboardSection />,
			},
			{
				value: "background",
				label: "Background",
				icon: "image",
				about: "What's behind the whole drawing",
				content: <BackgroundSection doc={doc} />,
			},
			{
				value: "palette",
				label: "Palette",
				icon: "palette",
				about: "The colors kept with the document",
				content: <PaletteSection palette={doc.palette} />,
			},
		],
	},
	{
		id: "brush",
		owner: { kind: "What you draw with", name: "Brush", icon: "brush" },
		tabs: [
			{
				value: "brush",
				label: "New shapes",
				icon: "brush",
				about: "How the next shapes you draw will look",
				content: <BrushTab swatches={doc.palette} />,
			},
		],
	},
];

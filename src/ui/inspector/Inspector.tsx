import { useEffect, useRef, useState } from "react";

import { LIGHTS_ID, usePixelOptions } from "#/editor/pixels/options";
import { layerInHand } from "#/editor/pixels/pictures";
import type { TToolId } from "#/editor/store/store";
import { useEditor } from "#/editor/store/store";

import { PanelFilter, RailTabs, Unseen } from "../kit";
import { useBlocksShown } from "../pixels/BlockPanel";
import { PIXEL_LIGHT_TAB } from "../pixels/PixelPanel";
import { useBlocks } from "../pixels/useBlocks";
import { usePicture } from "../pixels/usePicture";
import { Subheader } from "../shell/Subheader";
import { useNarrowLayout } from "../shell/useMediaQuery";

import { PanelHeader, type TScope } from "./PanelHeader";
import { documentScopesOf } from "./tabs/DocumentTabs";
import { pixelScopesOf } from "./tabs/PixelTabs";
import { ownerOfSelected, selectedIn, shapeTabsOf } from "./tabs/ShapeTabs";
import { isShapeTab } from "./tabs/tabTypes";

import styles from "./Inspector.module.css";

/** The tools that make shapes: with one in hand and nothing selected, the brush's settings show. */
const DRAWING_TOOLS: TToolId[] = [
	"pen",
	"pencil",
	"dot",
	"rect",
	"ellipse",
	"polygon",
	"star",
	"grid",
	"text",
];

/** Whose settings a drawing's work calls for: what's selected, else what's drawn with, else the whole. */
const useDrawing = () => {
	const doc = useEditor((s) => s.doc);
	// While playing, the fields stay as they were: following every frame would cost the animation its smoothness.
	const time = useEditor((s) => (s.isPlaying ? 0 : s.time));
	const selection = useEditor((s) => s.selection);
	const enteredGroupId = useEditor((s) => s.enteredGroupId);
	const isDrawing = DRAWING_TOOLS.includes(useEditor((s) => s.tool));
	const selected = selectedIn({ doc, selection, enteredGroupId, time });
	const isEditing = !!selected?.editing;
	const shownKey = `${isEditing ? "editing" : "shapes"}:${selected?.shapeIds.join() ?? ""}`;
	const called: TScope = selected ? "selection" : isDrawing ? "brush" : "whole";

	return {
		scopes: [
			...documentScopesOf(doc),
			...(selected
				? [
						{
							id: "selection" as const,
							owner: ownerOfSelected(selected),
							tabs: shapeTabsOf(selected),
						},
					]
				: []),
		],
		called,
		isEditing,
		shownKey,
		scopeKey: `${shownKey}|${isDrawing}`,
	};
};

/** The same for a pixel picture: the blocks or the layer in hand, the brush, or the picture. */
const usePixelWork = () => {
	const tool = useEditor((s) => s.tool);
	const isPainting = tool === "pixels";
	const blocks = useBlocksShown();
	const kit = useBlocks();
	const areLightsInHand = usePixelOptions((s) => s.toolId === LIGHTS_ID);
	const layerId = usePixelOptions((s) => s.layerId);
	const { shape: picture } = usePicture();
	const layer = picture ? layerInHand(picture.pixels, layerId) : undefined;
	const isLighting = isPainting && areLightsInHand;
	const hasLayer = !isPainting && layerId !== null && !!layer;
	const called: TScope = isLighting
		? "whole"
		: blocks || hasLayer
			? "selection"
			: isPainting
				? "brush"
				: "whole";

	return {
		scopes: pixelScopesOf({ picture, layer, blocks, kit }),
		called,
		isLighting,
		scopeKey: [
			tool,
			areLightsInHand,
			blocks?.looks.map((look) => ("id" in look ? look.id : "new")).join(),
			!isPainting && layerId,
		].join("|"),
	};
};

/** The properties of whatever is selected: the document and the brush when nothing is. */
export const Inspector = () => {
	const isInPixels = useEditor((s) => s.isInPixels);
	const drawing = useDrawing();
	const pixels = usePixelWork();
	const { scopes, called, scopeKey } = isInPixels ? pixels : drawing;
	const { shownKey } = drawing;
	const remembered = useEditor((s) => s.preferences.inspectorTab);
	const setPreferences = useEditor((s) => s.setPreferences);
	const query = useEditor((s) => s.inspectorQuery);
	const setQuery = useEditor((s) => s.setInspectorQuery);
	const isNarrow = useNarrowLayout();
	const isSearched = query.trim() !== "";
	// Another one picked by hand stays until something else is selected or drawn with.
	const [pickedScope, setPickedScope] = useState<{ key: string; scope: TScope } | null>(null);
	const isPickedByHand = pickedScope?.key === scopeKey;
	const wantedScope = isPickedByHand ? pickedScope.scope : called;
	const [lastTabs, setLastTabs] = useState<Partial<Record<TScope, string>>>({});
	// Points being edited are in Shape, until another tab is picked.
	const { isEditing } = drawing;
	const [hasLeftShape, setHasLeftShape] = useState(false);

	if (hasLeftShape && !isEditing) {
		setHasLeftShape(false);
	}

	const isDocumentAsked = useEditor((s) => s.asksDocumentSettings);
	const setDocumentAsked = useEditor((s) => s.setAsksDocumentSettings);
	useEffect(() => {
		if (isDocumentAsked) {
			setPickedScope({ key: scopeKey, scope: "whole" });
			setLastTabs((tabs) => ({ ...tabs, whole: isInPixels ? "pixelSize" : "artboard" }));
			setDocumentAsked(false);
		}
	}, [isDocumentAsked, setDocumentAsked, scopeKey, isInPixels]);

	const shownScope = scopes.find(({ id }) => id === wantedScope) ?? scopes[0];
	const { tabs, owner } = shownScope;
	const isOfShapes = shownScope.id === "selection" && !isInPixels;
	const wantedTab = isOfShapes
		? isEditing && !hasLeftShape
			? "shape"
			: remembered
		: isInPixels && pixels.isLighting && !isPickedByHand
			? PIXEL_LIGHT_TAB
			: lastTabs[shownScope.id];
	const shownTab = tabs.find((tab) => tab.value === wantedTab && !tab.disabledReason) ?? tabs[0];

	// Another thing to show starts at its top, not where the last one was scrolled to.
	const scroller = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (scopeKey && wantedScope && shownTab.value && scroller.current) {
			scroller.current.scrollTop = 0;
		}
	}, [scopeKey, wantedScope, shownTab.value]);

	const openTab = (value: string) => {
		const to = scopes.find((scope) => scope.tabs.some((tab) => tab.value === value));

		if (!to) {
			return;
		}

		setPickedScope({ key: scopeKey, scope: to.id });
		setQuery("");

		if (isShapeTab(value)) {
			setPreferences({ inspectorTab: value });
			setHasLeftShape(isEditing);
		} else {
			setLastTabs({ ...lastTabs, [to.id]: value });
		}
	};

	return (
		<section
			className={styles.inspector}
			aria-label="Inspector"
			data-part=""
			data-reserves-action=""
		>
			<Unseen as="h2">Inspector</Unseen>

			<RailTabs
				label="Settings"
				isAcross={isNarrow}
				value={shownTab.value}
				groups={scopes.map((scope) => ({
					id: scope.id,
					name: scope.owner.name,
					tabs: scope.tabs,
				}))}
				showsNoneOpen={isSearched}
				onChange={openTab}
			>
				<PanelHeader
					key={shownKey}
					owner={owner}
					tab={shownTab.label}
					query={query}
					onQuery={setQuery}
				/>

				<div ref={scroller} className={styles.body} data-tab={shownTab.value}>
					<PanelFilter query={query}>
						{isSearched
							? // The thing selected comes first: what's looked for is most often its.
								[...scopes].reverse().map((scope) =>
									scope.tabs
										.filter((tab) => !tab.disabledReason)
										.map((tab) => (
											<div key={`${scope.id} ${tab.value}`} className={styles.found}>
												<Subheader kind={scope.owner.name} title={tab.label} />

												{tab.content}
											</div>
										)),
								)
							: shownTab.content}
					</PanelFilter>

					<p className={styles.nothingFound}>No matching settings.</p>
				</div>
			</RailTabs>
		</section>
	);
};

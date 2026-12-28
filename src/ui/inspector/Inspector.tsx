import { type ReactNode, useEffect, useRef, useState } from "react";

import { writePath } from "#/doc/animation/animatable";
import { poseGroup, poseShape } from "#/doc/animation/pose";
import { wholeGroupOf } from "#/doc/groups";
import { changeGroup, changeShapes } from "#/editor/animating/change";
import { motionsOn } from "#/editor/animating/readyMotions";
import { followOfRiders, ridersOf } from "#/editor/commands/follow";
import { renameGroup } from "#/editor/commands/groups";
import { renameShape } from "#/editor/commands/hiding";
import { textAndLineOf, textsOnLine } from "#/editor/commands/text";
import { setLayer } from "#/editor/pixels/layers";
import { LIGHTS_ID, usePixelOptions } from "#/editor/pixels/options";
import { layerInHand } from "#/editor/pixels/pictures";
import { editedShape, selectedShapes, useEditor } from "#/editor/store/store";

import { PanelFilter, RailTabs, Unseen } from "../kit";
import { BlockPanel, canShine, nameOfBlocks, useBlocksShown } from "../pixels/BlockPanel";
import {
	PIXEL_LIGHT_TAB,
	PixelBrushPanel,
	PixelLayerPanel,
	pixelPictureTabs,
} from "../pixels/PixelPanel";
import { useBlocks } from "../pixels/useBlocks";
import { usePicture } from "../pixels/usePicture";
import { Subheader } from "../shell/Subheader";
import { useNarrowLayout } from "../shell/useMediaQuery";

import { EffectsSection } from "./EffectsSection";
import { type IOwner, PanelHeader, type TScope } from "./PanelHeader";
import { StampsSection } from "./StampsSection";
import {
	DotsSection,
	FillSection,
	GlowSection,
	type ILookTarget,
	StrokeSection,
} from "./StyleSections";
import {
	ArtboardSection,
	BackgroundSection,
	PaletteSection,
	PatternInside,
} from "./sections/DocumentSections";
import { FacetsSection } from "./sections/FacetsSection";
import {
	ContentsSection,
	GroupLookSection,
	GroupSection,
	PatternSection,
} from "./sections/GroupSections";
import { LightSection } from "./sections/LightSection";
import {
	FollowSection,
	ReadyMotionsSection,
	TrailSectionOfSelection,
} from "./sections/MotionSections";
import { SelectionSection } from "./sections/SelectionSection";
import {
	AppearanceSection,
	LinkSection,
	lookTargetOf,
	PixelsSection,
} from "./sections/ShapeSections";
import { SymmetrySection } from "./sections/SymmetrySection";
import { CarriedTextSection, TextAndLineSection, TextSection } from "./sections/TextSections";
import { TransformSection } from "./sections/TransformSection";
import {
	DRAWING_TOOLS,
	type IPanelTab,
	type IScopeTabs,
	isShapeTab,
	TAB_ABOUT,
	TAB_ICONS,
	TAB_LABELS,
	TAB_ORDER,
	type TTab,
} from "./tabs";

import styles from "./Inspector.module.css";

/** The properties of whatever is selected: the document and the brush when nothing is. */
export const Inspector = () => {
	const doc = useEditor((s) => s.doc);
	// While playing, the fields stay as they were: redrawing them every frame would cost the animation its smoothness.
	const time = useEditor((s) => (s.isPlaying ? 0 : s.time));
	const selection = useEditor((s) => s.selection);
	const brush = useEditor((s) => s.brush);
	const setBrush = useEditor((s) => s.setBrush);
	const tool = useEditor((s) => s.tool);
	const isInPixels = useEditor((s) => s.isInPixels);
	const blocksShown = useBlocksShown();
	const blockKit = useBlocks();
	const areLightsInHand = usePixelOptions((s) => s.toolId === LIGHTS_ID);
	const pixelLayerId = usePixelOptions((s) => s.layerId);
	const { shape: picture } = usePicture();
	const remembered = useEditor((s) => s.preferences.inspectorTab);
	const setPreferences = useEditor((s) => s.setPreferences);
	const query = useEditor((s) => s.inspectorQuery);
	const setQuery = useEditor((s) => s.setInspectorQuery);
	const isNarrow = useNarrowLayout();
	const enteredGroupId = useEditor((s) => s.enteredGroupId);
	const editing = editedShape({ doc, selection });
	const shapes = editing ? [editing] : selectedShapes({ doc, selection });
	const first = shapes[0];
	// A group selected whole is shown as the group, with its own settings alone. Stepped into, with
	// everything in it selected, it's those shapes that are shown: that's how they're styled together.
	const whole = first && !editing ? wholeGroupOf(doc, shapes) : undefined;
	const group = whole && whole.id !== enteredGroupId ? whole : undefined;
	// Points being edited are in Shape, until another tab is picked.
	const moment = editing ? "editing" : "";
	const [passed, setPassed] = useState("");

	if (passed !== "" && passed !== moment) {
		setPassed("");
	}

	// A different thing to show starts at its top, not where the last one was scrolled to.
	const scroller = useRef<HTMLDivElement>(null);
	const shownKey = `${editing ? "editing" : "shapes"}:${shapes.map((shape) => shape.id).join()}`;
	// Whose settings show follows what's done: what was just selected, else what's drawn with,
	// else the whole of it. Another picked by hand stays until something else is selected or drawn with.
	const isDrawing = DRAWING_TOOLS.includes(tool);
	const layer = picture ? layerInHand(picture.pixels, pixelLayerId) : undefined;
	const scopeKey = isInPixels
		? [
				tool,
				areLightsInHand,
				blocksShown?.looks.map((look) => ("id" in look ? look.id : "new")).join(),
				tool !== "pixels" && pixelLayerId,
			].join("|")
		: `${shownKey}|${isDrawing}`;
	const called: TScope = isInPixels
		? tool === "pixels" && areLightsInHand
			? "whole"
			: blocksShown
				? "selection"
				: tool === "pixels"
					? "brush"
					: pixelLayerId !== null && layer
						? "selection"
						: "whole"
		: first
			? "selection"
			: isDrawing
				? "brush"
				: "whole";
	const [pickedScope, setPickedScope] = useState<{ key: string; scope: TScope } | null>(null);
	const wantedScope = pickedScope?.key === scopeKey ? pickedScope.scope : called;
	// Which of its tabs each was last left on; a shape's is remembered between visits as well.
	const [lastTabs, setLastTabs] = useState<Partial<Record<TScope, string>>>({});
	const isDocumentAsked = useEditor((s) => s.asksDocumentSettings);
	const setDocumentAsked = useEditor((s) => s.setAsksDocumentSettings);
	useEffect(() => {
		if (isDocumentAsked) {
			setPickedScope({ key: scopeKey, scope: "whole" });
			setLastTabs((tabs) => ({ ...tabs, whole: isInPixels ? "pixelSize" : "artboard" }));
			setDocumentAsked(false);
		}
	}, [isDocumentAsked, setDocumentAsked, scopeKey, isInPixels]);

	const content: Record<TTab, ReactNode> = {
		shape: null,
		style: null,
		motion: null,
		effects: null,
	};
	const off: Partial<Record<TTab, string>> = {};
	const marks: Partial<Record<TTab, string>> = {};
	let thing: IOwner | null = null;
	const brushTarget: ILookTarget = {
		look: brush,
		change: (recipe) => {
			const next = structuredClone(useEditor.getState().brush);
			recipe(next);
			setBrush(next);
		},
		clearAnimatable: () => {},
		set: (property, value) => {
			const next = structuredClone(useEditor.getState().brush);
			writePath(next, property, value);
			setBrush(next);
		},
		shapeIds: [],
		swatches: doc.palette,
		idPrefix: "brush",
	};
	const brushSections = (
		<>
			<StrokeSection target={brushTarget} />

			<StampsSection target={brushTarget} />

			<FillSection target={brushTarget} />

			<GlowSection target={brushTarget} />

			<DotsSection target={brushTarget} />
		</>
	);

	if (first) {
		const shapeIds = shapes.map((shape) => shape.id);
		const shown = poseShape(doc, first, time, false);
		const target = lookTargetOf(shown, shapeIds, doc.palette);
		const props = { shown, shapeIds, doc };
		// The name several shapes share, numbers aside: what renaming them starts from.
		const bases = new Set(shapes.map((shape) => shape.name.replace(/ \d+$/, "")));
		const contents = group ? (
			<>
				{group.pattern && <PatternSection group={group} />}

				<ContentsSection group={group} count={shapes.length} />
			</>
		) : null;
		const isOne = shapes.length === 1;
		thing = {
			inside: !group && whole ? whole.name : undefined,
			kind: editing
				? "Editing"
				: group
					? "Group"
					: isOne && first.pixels
						? "Picture"
						: shapes.every((shape) => shape.text)
							? isOne
								? "Text"
								: "Texts"
							: isOne
								? "Shape"
								: "Shapes",
			icon: editing
				? "edit"
				: group
					? "folder"
					: isOne && first.pixels
						? "grid"
						: shapes.every((shape) => shape.text)
							? "text"
							: "shapes",
			name: group || isOne ? (group?.name ?? first.name) : `${shapes.length} selected`,
			renameFrom: !group && !isOne ? (bases.size === 1 ? [...bases][0] : "") : undefined,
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
		content.shape = (
			<>
				{editing && (
					<SelectionSection shape={editing} shown={shown} selection={selection} doc={doc} />
				)}

				{first.pixels && shapes.length === 1 && <PixelsSection shape={first} />}

				{first.text && shapes.length === 1 && <TextSection shape={first} shown={shown} />}

				{!editing && textAndLineOf(shapes) && <TextAndLineSection />}

				{!editing && shapes.length === 1 && textsOnLine(doc, first.id).length > 0 && (
					<CarriedTextSection texts={textsOnLine(doc, first.id)} />
				)}

				{group ? (
					<>
						<GroupSection group={group} />

						{contents}
					</>
				) : (
					<>
						<TransformSection {...props} />

						<LinkSection shapes={shapes} />
					</>
				)}
			</>
		);
		content.style = (
			<>
				{group ? (
					<GroupLookSection group={group} />
				) : (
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
				)}
			</>
		);

		if (editing) {
			off.motion = "Leave point editing first";
		} else {
			content.motion = (
				<>
					<ReadyMotionsSection />

					<FollowSection />

					<TrailSectionOfSelection />
				</>
			);
		}

		content.effects = (
			<>
				{group ? (
					<EffectsSection
						id="group-effects"
						effects={poseGroup(doc, group, time).effects}
						ownerIds={[group.id]}
						isForGroup
						onChange={(recipe, coalesce) =>
							changeGroup(
								group.id,
								(draft) => recipe(draft.effects),
								coalesce && `group-${coalesce}`,
							)
						}
					/>
				) : (
					<>
						<EffectsSection
							effects={shown.effects}
							ownerIds={shapeIds}
							isUndashed={first.stroke.dashLength === 0}
							onChange={(recipe, coalesce) =>
								// Effects are edited on the first shape and copied to the rest of the selection as they are.
								changeShapes(shapeIds, (draft) => recipe(draft.effects), coalesce)
							}
						/>

						<SymmetrySection {...props} />
					</>
				)}
			</>
		);

		if (!editing && motionsOn({ doc, selection }, "selection").motions.length > 0) {
			marks.motion = "Has a ready-made motion";
		} else if (
			!editing &&
			!off.motion &&
			followOfRiders(ridersOf({ doc, selection, enteredGroupId }))
		) {
			marks.motion = "On a motion path";
		}

		if (
			group ? group.effects.length > 0 : first.effects.length > 0 || first.symmetry.kind !== "none"
		) {
			marks.effects = "Has effects";
		}
	}

	const wanted = moment !== "" && passed !== moment ? "shape" : remembered;
	const open: TTab = off[wanted] ? "shape" : wanted;
	useEffect(() => {
		// Read so the effect runs again for each new thing shown, and for each tab.
		if (scopeKey && wantedScope && open && lastTabs && scroller.current) {
			scroller.current.scrollTop = 0;
		}
	}, [scopeKey, wantedScope, open, lastTabs]);
	const isSearched = query.trim() !== "";

	if (isInPixels) {
		thing = blocksShown
			? {
					kind: blocksShown.arePicked ? "Block" : "Block to place",
					icon: "shapes",
					name: nameOfBlocks(blocksShown.looks, blockKit),
				}
			: layer && picture
				? {
						kind: "Layer",
						icon: "layers",
						name: layer.name || "Layer",
						onRename: (name) => setLayer(picture, layer.id, { name: name.slice(0, 80) }),
					}
				: null;
	}

	const shines = blockKit !== null && blocksShown !== null && canShine(blockKit, blocksShown.looks);
	// The whole of it, what's drawn next, and what's selected: whose a setting is, is which group its tab is in.
	const groups: IScopeTabs[] = [
		{
			id: "whole",
			owner: isInPixels
				? { kind: "Picture", name: picture?.name ?? "New picture", icon: "grid" }
				: { kind: "Document", name: doc.name, icon: "file" },
			tabs: isInPixels
				? pixelPictureTabs()
				: [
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
					label: isInPixels ? "Color" : "New shapes",
					icon: "brush",
					about: isInPixels
						? "What the tools paint with"
						: "How the next shapes you draw will look",
					content: isInPixels ? <PixelBrushPanel /> : brushSections,
				},
			],
		},
	];

	if (thing) {
		const tabs: IPanelTab[] = !isInPixels
			? TAB_ORDER.map((value) => ({
					value,
					// The first is what the thing is: a group's own settings aren't a shape's.
					label: value === "shape" && group ? "Group" : TAB_LABELS[value],
					icon: value === "shape" && thing ? thing.icon : TAB_ICONS[value],
					about: TAB_ABOUT[value],
					disabledReason: off[value],
					mark: marks[value],
					content: content[value],
				}))
			: !blocksShown
				? [
						{
							value: "layer",
							label: "Layer",
							icon: "layers",
							about: "Its opacity and how it blends",
							content: <PixelLayerPanel />,
						},
					]
				: [
						{
							value: "block",
							label: "Block",
							icon: "shapes",
							about: "Its size and turn",
							content: <BlockPanel part="block" />,
						},
						{
							value: "blockLook",
							label: "Look",
							icon: "sliders",
							about: "Its parts and colors",
							content: <BlockPanel part="look" />,
						},
						{
							value: "blockLight",
							label: "Own light",
							icon: "lamp",
							about: "The light it gives off",
							disabledReason: shines ? undefined : "It gives no light",
							content: <BlockPanel part="light" />,
						},
					];
		groups.push({ id: "selection", owner: thing, tabs });
	}

	const shownGroup =
		groups.find(({ id }) => id === wantedScope) ?? groups.find(({ id }) => id === "whole");

	if (!shownGroup) {
		return null;
	}

	const wantedTab =
		shownGroup.id === "selection" && !isInPixels
			? open
			: // The Lights tool's own settings, until another tab is picked.
				isInPixels && tool === "pixels" && areLightsInHand && pickedScope?.key !== scopeKey
				? PIXEL_LIGHT_TAB
				: lastTabs[shownGroup.id];
	const shownTab =
		shownGroup.tabs.find((tab) => tab.value === wantedTab && !tab.disabledReason) ??
		shownGroup.tabs[0];
	const openTab = (value: string) => {
		const to = groups.find(({ tabs }) => tabs.some((tab) => tab.value === value));

		if (!to) {
			return;
		}

		setPickedScope({ key: scopeKey, scope: to.id });
		setQuery("");

		if (isShapeTab(value)) {
			setPreferences({ inspectorTab: value });
			setPassed(moment);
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
				groups={groups.map(({ id, owner, tabs }) => ({ id, name: owner.name, tabs }))}
				showsNoneOpen={isSearched}
				onChange={openTab}
			>
				<PanelHeader
					key={shownKey}
					owner={shownGroup.owner}
					tab={shownTab.label}
					query={query}
					onQuery={setQuery}
				/>

				<div ref={scroller} className={styles.body} data-tab={shownTab.value}>
					<PanelFilter query={query}>
						{isSearched
							? // The thing selected comes first: what's looked for is most often its.
								[...groups].reverse().map(({ id, owner, tabs }) =>
									tabs
										.filter((tab) => !tab.disabledReason)
										.map((tab) => (
											<div key={`${id} ${tab.value}`} className={styles.found}>
												<Subheader kind={owner.name} title={tab.label} />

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

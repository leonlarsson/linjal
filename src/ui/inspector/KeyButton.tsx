import { keyStateOf } from "#/editor/animating/animate";
import { toggleKey } from "#/editor/commands/keyframes";
import { useEditor } from "#/editor/store/store";

import { IconButton } from "../kit";

interface IKeyButtonProps {
	shapeIds: string[];
	/** The animatable property it sets keyframes for, or several that are keyframed together. */
	property: string | string[];
	/** What the property is called, for the tooltip. */
	name: string;
}

/** How a property stands at the playhead: no keyframes, keyframes elsewhere, or one right here. */
export type TKeyToggleState = "none" | "animated" | "onKey";

interface IKeyToggleProps {
	state: TKeyToggleState;
	/** What the property is called, for the tooltip. */
	name: string;
	onToggle: () => void;
}

/**
 * The diamond next to an animatable field: hollow while the property has no keyframes, amber
 * when it's animated, and filled when there's a keyframe right at the playhead. Clicking sets
 * a keyframe here, or removes the one that's here. It holds no keyframes itself: the editor's
 * fields give it the document's (`KeyButton`), the patterns page its picture's.
 */
export const KeyToggle = ({ state, name, onToggle }: IKeyToggleProps) => {
	const label =
		state === "onKey"
			? `Remove ${name} keyframe`
			: state === "animated"
				? `Add ${name} keyframe`
				: `Animate ${name}`;

	return (
		<IconButton
			icon={state === "onKey" ? "keyframeFilled" : "keyframe"}
			label={label}
			size="sm"
			tone="amber"
			isBare
			isActive={state !== "none"}
			onClick={onToggle}
		/>
	);
};

/** A `KeyToggle` for the document's shapes or groups in the editor. */
export const KeyButton = ({ shapeIds, property, name }: IKeyButtonProps) => {
	const properties = Array.isArray(property) ? property : [property];
	const state = useEditor((s) => {
		const states = shapeIds[0]
			? properties.map((one) => keyStateOf(s.doc, shapeIds[0], one, s.time))
			: [];

		return states.includes("onKey") ? "onKey" : states.includes("animated") ? "animated" : "none";
	});

	return (
		<KeyToggle
			state={state}
			name={name}
			onToggle={() => {
				for (const id of shapeIds) {
					for (const one of properties) {
						toggleKey(id, one, state !== "onKey");
					}
				}
			}}
		/>
	);
};

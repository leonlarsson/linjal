import { LARGEST_SIDE } from "#/doc/artboard";
import { fitArtboardIfLost } from "#/editor/canvas/view";
import {
	fitArtboardToArtwork,
	fitArtboardToSelection,
	setArtboardOptions,
	setArtboardSize,
	setScalesArtwork,
} from "#/editor/commands/artboard";
import { useEditor } from "#/editor/store/store";

import {
	AnchorField,
	AnchorPad,
	Button,
	Field,
	IconButton,
	InlineNumber,
	LabeledSwitch,
	Popover,
	SelectField,
	SwitchField,
	Tooltip,
	VectorField,
} from "../kit";

import styles from "./ArtboardSettings.module.css";

/**
 * How the artboard is resized: its size, what holds still and whether the artwork follows.
 * The inspector's Artboard section and the Artboard tool's bar show the same settings.
 */

const PRESETS: { label: string; width: number; height: number }[] = [
	{ label: "32 × 32", width: 32, height: 32 },
	{ label: "64 × 64", width: 64, height: 64 },
	{ label: "128 × 128", width: 128, height: 128 },
	{ label: "256 × 256", width: 256, height: 256 },
	{ label: "512 × 512", width: 512, height: 512 },
	{ label: "1024 × 1024", width: 1024, height: 1024 },
	{ label: "1280 × 720", width: 1280, height: 720 },
	{ label: "1920 × 1080", width: 1920, height: 1080 },
	{ label: "1080 × 1920", width: 1080, height: 1920 },
];

const ANCHOR_HINT =
	"What stays where it is when a size is typed or picked: the artboard grows away from it.";
const SCALE_HINT =
	"The artwork gets larger or smaller with the artboard: its lines, dots and glows too.";
const LINK_LABEL = "Keep proportion";
const LINK_HINT = "Changing one side changes the other by as much.";
const TO_ARTWORK_HINT = "Fits everything that's drawn, through the whole animation.";
const TO_SELECTION_HINT = "Fits the selected shapes, through the whole animation.";
const NO_SELECTION_REASON = "Select a shape first";

const useArtboard = () => {
	const width = useEditor((s) => s.doc.width);
	const height = useEditor((s) => s.doc.height);
	const options = useEditor((s) => s.toolOptions);
	const hasSelection = useEditor((s) => s.selection.shapeIds.length > 0);

	return { width, height, options, hasSelection };
};

const setLinked = (artboardKeepsProportion: boolean) =>
	setArtboardOptions({ artboardKeepsProportion });

/** The inspector's Artboard section's fields. */
export const ArtboardFields = () => {
	const { width, height, options, hasSelection } = useArtboard();
	const preset = PRESETS.find((size) => size.width === width && size.height === height);

	return (
		<>
			<VectorField
				label="Size"
				labels={["W", "H"]}
				value={[width, height]}
				min={1}
				max={LARGEST_SIDE}
				step={1}
				link={{
					isLinked: options.artboardKeepsProportion,
					onChange: setLinked,
					label: LINK_LABEL,
					about: LINK_HINT,
				}}
				// The other side is worked out from the size the typing began at, not from this step's.
				onChange={(size, changed) =>
					setArtboardSize(changed === 0 ? { width: size[0] } : { height: size[1] })
				}
			/>

			<SelectField
				label="Preset"
				value={preset?.label ?? "custom"}
				options={[
					...PRESETS.map((size) => ({ value: size.label, label: size.label })),
					{ value: "custom", label: "Custom", disabled: true },
				]}
				onChange={(label) => {
					const size = PRESETS.find((candidate) => candidate.label === label);

					if (size) {
						setArtboardSize({ width: size.width, height: size.height }, false);
						// Picked from a list, it can be many times what it was, or a fraction.
						// (One that's typed or dragged goes through sizes on its way, and the view would jump about under it.).
						fitArtboardIfLost();
					}
				}}
			/>

			<AnchorField
				label="Anchor"
				hint={ANCHOR_HINT}
				value={options.artboardAnchor}
				onChange={(artboardAnchor) => setArtboardOptions({ artboardAnchor })}
			/>

			<SwitchField
				label="Scale artwork"
				hint={SCALE_HINT}
				checked={options.artboardScalesArtwork}
				onChange={setScalesArtwork}
			/>

			<Field label="Resize to">
				<div className={styles.actions}>
					<Tooltip label="Resize to artwork" about={TO_ARTWORK_HINT}>
						<Button size="sm" onClick={fitArtboardToArtwork}>
							Artwork
						</Button>
					</Tooltip>

					<Button
						size="sm"
						disabled={!hasSelection}
						disabledReason={NO_SELECTION_REASON}
						onClick={fitArtboardToSelection}
					>
						Selection
					</Button>
				</div>
			</Field>
		</>
	);
};

/** The Artboard tool's settings in the options bar. */
export const ArtboardOptions = () => {
	const { width, height, options, hasSelection } = useArtboard();

	return (
		<>
			<span className={styles.size}>
				<InlineNumber
					label="W"
					value={width}
					min={1}
					max={LARGEST_SIDE}
					width={72}
					onChange={(next) => setArtboardSize({ width: next })}
				/>

				<IconButton
					size="sm"
					isBare
					icon={options.artboardKeepsProportion ? "link" : "unlink"}
					label={LINK_LABEL}
					about={LINK_HINT}
					isActive={options.artboardKeepsProportion}
					onClick={() => setLinked(!options.artboardKeepsProportion)}
				/>

				<InlineNumber
					label="H"
					value={height}
					min={1}
					max={LARGEST_SIDE}
					width={72}
					onChange={(next) => setArtboardSize({ height: next })}
				/>
			</span>

			<Popover
				label="Anchor"
				trigger={
					<Button variant="ghost" icon="target">
						Anchor
					</Button>
				}
			>
				<div className={styles.anchor}>
					<AnchorPad
						label="Anchor"
						value={options.artboardAnchor}
						onChange={(artboardAnchor) => setArtboardOptions({ artboardAnchor })}
					/>

					<p className={styles.about}>{ANCHOR_HINT}</p>
				</div>
			</Popover>

			<LabeledSwitch
				label="Scale artwork"
				about={SCALE_HINT}
				checked={options.artboardScalesArtwork}
				onChange={setScalesArtwork}
			/>

			<Tooltip label="Resize to artwork" about={TO_ARTWORK_HINT}>
				<Button variant="ghost" onClick={fitArtboardToArtwork}>
					Resize to artwork
				</Button>
			</Tooltip>

			{hasSelection ? (
				<Tooltip label="Resize to selection" about={TO_SELECTION_HINT}>
					<Button variant="ghost" onClick={fitArtboardToSelection}>
						Resize to selection
					</Button>
				</Tooltip>
			) : (
				<Button variant="ghost" disabled disabledReason={NO_SELECTION_REASON}>
					Resize to selection
				</Button>
			)}
		</>
	);
};

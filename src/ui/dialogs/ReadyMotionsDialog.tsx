import { type RefObject, useEffect, useMemo, useRef, useState } from "react";

import {
	type IReadyMotion,
	READY_MOTIONS,
	readyMotionOf,
	readyMotionsOf,
} from "#/doc/readyMotions";
import { type TMotionOrder, type TMotionParts, type TReadyMotion } from "#/doc/schema/animation";
import {
	applyMotions,
	isStillOtherwise,
	motionsOn,
	motionsPreview,
	newMotion,
	restingTime,
	startingTarget,
	suitedLoop,
	type TMotionTarget,
} from "#/editor/animating/readyMotions";
import { fitArtboardInto } from "#/editor/canvas/view";
import { editor, useEditor } from "#/editor/store/store";
import type { ITilesJob } from "#/render/playing/motionTiles";
import { useMotionTiles } from "#/render/playing/useMotionTiles";

import {
	Button,
	Dialog,
	Icon,
	IconButton,
	NumberField,
	OwnedFields,
	SegmentedField,
	SelectField,
	SliderField,
	SwitchField,
} from "../kit";
import { PickList, PickRow } from "../patterns/settings/PatternSettings";
import { useIsNear } from "../shell/useIsNear";
import { useMediaQuery } from "../shell/useMediaQuery";

import styles from "./ReadyMotionsDialog.module.css";

const FAMILIES: { id: IReadyMotion["family"]; name: string }[] = [
	{ id: "in", name: "Comes in" },
	{ id: "alive", name: "Stays alive" },
];

const ORDERS: { value: TMotionOrder; label: string }[] = [
	{ value: "auto", label: "Auto" },
	{ value: "leftToRight", label: "Left to right" },
	{ value: "rightToLeft", label: "Right to left" },
	{ value: "topToBottom", label: "Top to bottom" },
	{ value: "bottomToTop", label: "Bottom to top" },
	{ value: "fromMiddle", label: "From the middle" },
	{ value: "toMiddle", label: "To the middle" },
	{ value: "largestFirst", label: "Largest first" },
	{ value: "smallestFirst", label: "Smallest first" },
	{ value: "drawing", label: "As drawn" },
	{ value: "random", label: "Random" },
];

const PARTS: { value: TMotionParts; label: string }[] = [
	{ value: "auto", label: "Auto" },
	{ value: "shapes", label: "Every shape" },
	{ value: "groups", label: "By group" },
	{ value: "whole", label: "All as one" },
];

/** A tile's picture in screen pixels: as wide as it's shown, on a fine screen too. */
const TILE_WIDTH = 108;
const TILE_HEIGHT = 78;

interface ITileProps {
	info: IReadyMotion;
	isPicked: boolean;
	whyOff: string | null;
	scroller: RefObject<HTMLDivElement | null>;
	canvas: (element: HTMLCanvasElement | null) => void;
	onNear: (motionId: string, isNear: boolean) => void;
	onPick: () => void;
}

/** One motion as it looks on the drawing itself. */
const Tile = ({ info, isPicked, whyOff, scroller, canvas, onNear, onPick }: ITileProps) => {
	const tile = useRef<HTMLButtonElement>(null);
	const isNear = useIsNear(tile, scroller);
	useEffect(() => {
		onNear(info.id, isNear);
	}, [isNear]);

	return (
		<button
			ref={tile}
			type="button"
			className={styles.tile}
			data-motion={info.id}
			aria-pressed={isPicked}
			aria-disabled={whyOff !== null || undefined}
			aria-label={info.name}
			aria-description={whyOff ?? info.hint}
			onClick={() => {
				if (whyOff === null) {
					onPick();
				}
			}}
		>
			<span className={styles.picture}>
				{whyOff === null ? (
					<canvas ref={canvas} className={styles.canvas} />
				) : (
					<span className={styles.reason}>{whyOff}</span>
				)}
			</span>

			<span className={styles.name}>{info.name}</span>
		</button>
	);
};

interface IWall {
	job: ITilesJob;
	pickedId: string | null;
	onPick: (motionId: string) => void;
}

const Wall = ({ job, pickedId, onPick }: IWall) => {
	const scroller = useRef<HTMLDivElement>(null);
	const [nearIds, setNearIds] = useState<string[]>([]);
	const { canvasOf, whyOff } = useMotionTiles(job, nearIds);
	const setNear = (motionId: string, isNear: boolean) =>
		setNearIds((known) =>
			isNear
				? // In the order they're shown, so the first are drawn first.
					READY_MOTIONS.map(({ id }) => id).filter((id) => id === motionId || known.includes(id))
				: known.filter((id) => id !== motionId),
		);

	return (
		<div ref={scroller} className={styles.scroller}>
			{FAMILIES.map(({ id, name }) => (
				<fieldset key={id} className={styles.family}>
					<legend className={styles.familyName}>{name}</legend>

					{READY_MOTIONS.filter((info) => info.family === id).map((info) => (
						<Tile
							key={info.id}
							info={info}
							isPicked={info.id === pickedId}
							whyOff={whyOff[info.id] ?? null}
							scroller={scroller}
							canvas={canvasOf(info.id)}
							onNear={setNear}
							onPick={() => onPick(info.id)}
						/>
					))}
				</fieldset>
			))}
		</div>
	);
};

interface IMotionFieldsProps {
	motion: TReadyMotion;
	onChange: (patch: Partial<TReadyMotion>) => void;
}

/** The settings every motion has, the same for all. */
const MotionFields = ({ motion, onChange }: IMotionFieldsProps) => {
	const info = readyMotionOf(motion.motionId);
	const isIn = info?.family === "in";

	return (
		<>
			<SliderField
				label="Length"
				hint={
					isIn
						? "How long it takes until everything is in place."
						: "How long one round takes. It's fitted into the loop a whole number of times."
				}
				value={motion.length}
				min={0.3}
				max={isIn ? 6 : 12}
				step={0.1}
				suffix="s"
				onChange={(length) => onChange({ length })}
			/>

			<SliderField
				label="Amount"
				hint="How far, how much and how lively: 100% is as it's made."
				value={Math.round(motion.amount * 100)}
				min={0}
				max={200}
				step={5}
				suffix="%"
				onChange={(amount) => onChange({ amount: amount / 100 })}
			/>

			<SelectField
				label="Order"
				hint="Which parts go first. Auto goes by the motion and by how the drawing lies."
				value={motion.order}
				options={ORDERS}
				onChange={(order) => onChange({ order })}
			/>

			<SelectField
				label="Parts"
				hint="What moves by itself. Auto keeps a group whose shapes lie on each other as one thing, opens one whose shapes lie side by side, and takes a word letter by letter."
				value={motion.partsBy}
				options={PARTS}
				onChange={(partsBy) => onChange({ partsBy })}
			/>

			<SliderField
				label="Starts at"
				hint="How far into the loop it begins."
				value={motion.startTime}
				min={0}
				max={6}
				step={0.1}
				suffix="s"
				onChange={(startTime) => onChange({ startTime })}
			/>

			<SwitchField
				label="Goes out"
				hint={
					isIn
						? "It leaves before the loop ends, so it plays round and round. Off, it comes in and stays: export it to play once."
						: "What stays alive never leaves."
				}
				disabled={!isIn}
				checked={isIn && motion.goesOut}
				onChange={(goesOut) => onChange({ goesOut })}
			/>
		</>
	);
};

/**
 * The artwork is where the motion is seen large: it's moved out from under the dialog while
 * that's open. (Given to what's inside the dialog, which is there only once the dialog is.)
 */
const showArtworkBeside = (inside: HTMLDivElement | null) => {
	const dialog = inside?.closest("[role=dialog]")?.getBoundingClientRect();
	const canvas = document.querySelector("canvas")?.getBoundingClientRect();

	if (!dialog || !canvas) {
		return undefined;
	}

	const { width, height } = canvas;
	const beside = dialog.right - canvas.left;
	const above = dialog.top - canvas.top;

	// On a phone the dialog lies under the artwork rather than beside it.
	return fitArtboardInto(
		(width - beside) * height > above * width
			? { x: beside, y: 0, width: width - beside, height }
			: { x: 0, y: 0, width, height: above },
	);
};

const ReadyMotionsForm = ({ onClose }: { onClose: () => void }) => {
	const doc = useEditor((s) => s.doc);
	const setPreview = useEditor((s) => s.setPreview);
	const isPlaying = useEditor((s) => s.isPlaying);
	const isCalm = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [target, setTarget] = useState<TMotionTarget>(() => startingTarget(editor()));
	const hasSelection = useEditor((s) => s.selection.shapeIds.length > 0);
	/** What's there already, for what it's put on. */
	const found = useMemo(() => motionsOn(editor(), target), [target, doc]);
	const startFor = (at: typeof found) =>
		at.motions.length > 0 ? at.motions : [newMotion(READY_MOTIONS[0].id, at.ownerIds)];
	const [motions, setMotions] = useState<TReadyMotion[]>(() => startFor(found));
	const [pickedId, setPickedId] = useState<string | null>(() => motions[0]?.id ?? null);
	const picked = motions.find((motion) => motion.id === pickedId) ?? motions[0];
	const inPlaceOf = found.motions;
	// Where nothing else moves, the loop is as long as suits the motions until it's set by hand.
	const isStill = useMemo(() => isStillOtherwise(doc), [doc]);
	const [ownLoop, setOwnLoop] = useState<number | null>(() =>
		readyMotionsOf(doc).length > 0 &&
		doc.animation.duration !== suitedLoop(doc, { motions: [], inPlaceOf: [] })
			? doc.animation.duration
			: null,
	);
	const loopLength = !isStill
		? doc.animation.duration
		: (ownLoop ?? suitedLoop(doc, { motions, inPlaceOf }));
	const wanted = { motions, inPlaceOf, loopLength };

	useEffect(() => {
		setPreview(motionsPreview(wanted));
	}, [motions, inPlaceOf, loopLength]);
	useEffect(() => {
		const { time, isPlaying: wasPlaying } = editor();
		editor().setTime(0);
		editor().setPlaying(!isCalm);
		const { doc: before } = editor();

		return () => {
			setPreview(null);
			editor().setPlaying(wasPlaying);
			// Put on, everything that comes in is there where the playhead rests.
			editor().setTime(editor().doc === before ? time : restingTime(editor().doc));
		};
	}, []);

	const patch = (change: Partial<TReadyMotion>) =>
		setMotions(motions.map((motion) => (motion === picked ? { ...motion, ...change } : motion)));
	const pick = (motionId: string) => {
		const length = readyMotionOf(motionId)?.length;

		if (picked) {
			patch({ motionId, length });
		} else {
			const made = newMotion(motionId, found.ownerIds);
			setMotions([made]);
			setPickedId(made.id);
		}

		editor().setTime(0);
	};
	/** One more, of the kind there's none of yet: what comes in is joined by what stays alive. */
	const add = () => {
		const has = (family: IReadyMotion["family"]) =>
			motions.some((motion) => readyMotionOf(motion.motionId)?.family === family);
		const made = newMotion(has("in") ? "float" : "draw", found.ownerIds);
		setMotions([...motions, made]);
		setPickedId(made.id);
	};

	// The tiles show each motion as the one picked is set, on the drawing without any.
	const ratio = Math.min(window.devicePixelRatio || 1, 2);
	const { order = "auto", partsBy = "auto", amount = 1 } = picked ?? {};
	const job = useMemo(
		(): ITilesJob => ({
			doc,
			inPlaceOf: readyMotionsOf(doc),
			motions: READY_MOTIONS.map((info) => {
				const motion = newMotion(info.id, found.ownerIds, { order, partsBy, amount });
				// Small, there's less to look at while it rests: it goes sooner than on the canvas.
				const rest = info.family === "in" ? 0.8 : 0;
				const suited = suitedLoop(doc, { motions: [motion], inPlaceOf: readyMotionsOf(doc) });

				return { motion, loopLength: suited - rest };
			}),
			width: Math.round(TILE_WIDTH * ratio),
			height: Math.round(TILE_HEIGHT * ratio),
			// Pause holds the small pictures still too.
			isStill: isCalm || !isPlaying,
		}),
		[doc, found, order, partsBy, amount, ratio, isCalm, isPlaying],
	);
	const isChanging = inPlaceOf.length > 0;

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title={isChanging ? "Change motion" : "Add motion"}
			showsArtwork
			isColumn
			closeLabel="Cancel"
			confirm={{
				label: motions.length === 0 ? "Remove" : isChanging ? "Update" : "Add",
				disabled: motions.length === 0 && !isChanging,
				onConfirm: () => applyMotions(wanted),
			}}
			aside={
				<IconButton
					icon={isPlaying ? "pause" : "play"}
					label={isPlaying ? "Pause" : "Play"}
					onClick={() => editor().setPlaying(!isPlaying)}
				/>
			}
		>
			<div ref={showArtworkBeside} className={styles.form}>
				<Wall job={job} pickedId={picked?.motionId ?? null} onPick={pick} />

				<div className={styles.settings}>
					<SegmentedField
						label="Moves"
						value={target}
						options={[
							{ value: "drawing", label: "Whole drawing" },
							{
								value: "selection",
								label: "Selection",
								disabled: !hasSelection,
								disabledReason: hasSelection ? undefined : "Select something on the canvas first.",
							},
						]}
						onChange={(next) => {
							const at = motionsOn(editor(), next);
							const starting = startFor(at);
							setTarget(next);
							setMotions(starting);
							setPickedId(starting[0].id);
						}}
					/>

					<PickList
						label="Motions"
						hint="A drawing can have several: one that brings it in, say, and one that keeps it alive while it's there."
						add={
							<Button size="sm" icon="plus" onClick={add}>
								Add another
							</Button>
						}
					>
						{motions.map((motion) => {
							const info = readyMotionOf(motion.motionId);
							const name = info?.name ?? "Motion";

							return (
								<OwnedFields
									key={motion.id}
									name={name}
									owner={
										<PickRow
											name={name}
											sample={<Icon name={info?.family === "in" ? "film" : "waves"} size={14} />}
											text={`${name} · ${info?.family === "in" ? "comes in" : "stays alive"}`}
											isPicked={motion === picked}
											onPick={() => setPickedId(motion.id)}
											onRemove={() => {
												const left = motions.filter((one) => one !== motion);
												setMotions(left);
												setPickedId(left[0]?.id ?? null);
											}}
										/>
									}
								>
									{motion === picked && <MotionFields motion={motion} onChange={patch} />}
								</OwnedFields>
							);
						})}
					</PickList>

					<NumberField
						label="Loop length"
						hint={
							isStill
								? "How long the whole loop is. It suits the motions until you set it."
								: "Other things in this drawing move too, so its loop stays as it is. Change it in the timeline."
						}
						disabled={!isStill}
						value={loopLength}
						min={0.5}
						max={60}
						step={0.1}
						suffix="s"
						onChange={setOwnLoop}
					/>
				</div>
			</div>
		</Dialog>
	);
};

/** Animation → Add motion: ready-made motions, each shown on the drawing itself. */
export const ReadyMotionsDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "readyMotions");
	const setDialog = useEditor((s) => s.setDialog);

	// Mounted only while open, so it starts from what's there every time.
	return isOpen ? <ReadyMotionsForm onClose={() => setDialog(null)} /> : null;
};

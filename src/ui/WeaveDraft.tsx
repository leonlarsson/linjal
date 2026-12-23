import { useHotkeys } from "@tanstack/react-hotkeys";
import { type CSSProperties, type PointerEvent, useRef, useState } from "react";

import {
	draftOf,
	holdsTogether,
	MOST_OWN_STRANDS,
	randomDraft,
	readOwnDraft,
	resizedRows,
	rowsOfDraft,
	withCrossing,
} from "#/doc/patternWeaveDrafts";
import { OWN_DRAFTS } from "#/doc/patternWeaveLooks";
import type { TPattern } from "#/doc/schema";
import { Field, Hint, IconButton, SelectField, VectorField } from "#/ui/kit";

import styles from "./WeaveDraft.module.css";

interface IWeaveDraftProps {
	/** The style in hand, and what it's called. */
	style: { id: string; name: string };
	weave: TPattern["weave"];
	/** Why no draft says how it's woven, when none does. */
	disabledReason?: string;
	/** Given the rows as they are now, for Own draft to weave by. */
	onChange: (rows: string[]) => void;
}

/** What the list says for a draft that's none of those in it. */
const AS_IT_IS = "asItIs";

/**
 * How the strands go over and under, as a weaver writes it down: a square for each crossing,
 * filled where the strand that runs down is on top. It shows whichever style is in hand, and a
 * click on a crossing goes on from there, as a draft of one's own.
 */
export const WeaveDraft = ({ style, weave, disabledReason, onChange }: IWeaveDraftProps) => {
	const isOwn = style.id === "own";
	const isDisabled = disabledReason !== undefined;
	const rows = isOwn ? weave.ownDraft : rowsOfDraft(draftOf(style.id, weave));
	const draft = readOwnDraft(rows);
	const columns = draft?.columns ?? 0;
	const paper = useRef<HTMLFieldSetElement>(null);
	const [current, setCurrent] = useState({ i: 0, j: 0 });
	const at = { i: Math.min(current.i, columns - 1), j: Math.min(current.j, rows.length - 1) };
	// A drag outlives the render it began in, so it goes on from the rows as they are now.
	const latest = useRef(rows);
	latest.current = rows;
	/** Which way a drag turns the crossings it goes over: the way its first one went. */
	const paints = useRef<boolean | null>(null);

	const put = (i: number, j: number, isWarpOver: boolean) => {
		if ((latest.current[j]?.[i] === "1") === isWarpOver) {
			return;
		}
		latest.current = withCrossing(latest.current, i, j, isWarpOver);
		onChange(latest.current);
	};
	const crossingUnder = (event: PointerEvent<HTMLElement>) => {
		const box = event.currentTarget.getBoundingClientRect();
		const i = Math.floor(((event.clientX - box.left) / box.width) * columns);
		const j = Math.floor(((event.clientY - box.top) / box.height) * rows.length);
		return i >= 0 && j >= 0 && i < columns && j < rows.length ? { i, j } : null;
	};
	const move = (across: number, down: number) => {
		const i = Math.min(Math.max(at.i + across, 0), columns - 1);
		const j = Math.min(Math.max(at.j + down, 0), rows.length - 1);
		setCurrent({ i, j });
		paper.current?.querySelector<HTMLElement>(`[data-crossing="${i}-${j}"]`)?.focus();
	};
	useHotkeys(
		[
			{
				hotkey: "ArrowLeft",
				callback: () => move(-1, 0),
				options: { meta: { name: "Crossing to the left" } },
			},
			{
				hotkey: "ArrowRight",
				callback: () => move(1, 0),
				options: { meta: { name: "Crossing to the right" } },
			},
			{
				hotkey: "ArrowUp",
				callback: () => move(0, -1),
				options: { meta: { name: "Crossing above" } },
			},
			{
				hotkey: "ArrowDown",
				callback: () => move(0, 1),
				options: { meta: { name: "Crossing below" } },
			},
		],
		{ target: paper, enabled: !isDisabled },
	);

	const known = OWN_DRAFTS.find((one) => one.rows.join() === rows.join());
	return (
		<div className={styles.draft}>
			<SelectField
				label="Draft"
				hint={
					disabledReason ??
					"How the strands go over and under. Start from one of these, throw one, or click the squares below."
				}
				disabled={isDisabled}
				value={isOwn && known ? known.name : AS_IT_IS}
				options={[
					{ value: AS_IT_IS, label: isOwn ? "Custom" : style.name },
					...OWN_DRAFTS.map(({ name }) => ({ value: name, label: name })),
				]}
				onChange={(name) => {
					const picked = OWN_DRAFTS.find((one) => one.name === name);
					if (picked) {
						onChange(picked.rows);
					}
				}}
				action={
					<IconButton
						icon="dice"
						label="Random draft"
						size="sm"
						disabled={isDisabled}
						onClick={() => onChange(rowsOfDraft(randomDraft(Math.random)))}
					/>
				}
			/>

			<Field
				label="Crossings"
				hint={
					disabledReason ??
					"A square for each crossing, filled where the strand that runs down is on top. Click or drag to turn them over."
				}
				disabled={isDisabled}
			>
				<fieldset
					ref={paper}
					className={styles.paper}
					style={
						{
							"--columns": columns,
							gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
						} as CSSProperties
					}
					aria-label="Crossings"
					disabled={isDisabled}
					onPointerDown={(event) => {
						const under = crossingUnder(event);
						if (isDisabled || !under || event.button !== 0) {
							return;
						}
						event.currentTarget.setPointerCapture(event.pointerId);
						paints.current = latest.current[under.j][under.i] !== "1";
						setCurrent(under);
						put(under.i, under.j, paints.current);
					}}
					onPointerMove={(event) => {
						const under = paints.current === null ? null : crossingUnder(event);
						if (under && paints.current !== null) {
							setCurrent(under);
							put(under.i, under.j, paints.current);
						}
					}}
					onLostPointerCapture={() => {
						paints.current = null;
					}}
				>
					{rows.flatMap((_, j) =>
						Array.from({ length: columns }, (_, i) => {
							const isWarp = rows[j][i] === "1";
							return (
								<button
									// biome-ignore lint/suspicious/noArrayIndexKey: a crossing is known by its place
									key={`${i}-${j}`}
									type="button"
									className={styles.crossing}
									// One stop for the Tab key; the arrow keys go on from there.
									tabIndex={i === at.i && j === at.j ? 0 : -1}
									data-crossing={`${i}-${j}`}
									aria-pressed={isWarp}
									aria-label={`Strand ${i + 1} down over strand ${j + 1} across`}
									onClick={(event) => {
										// By the keyboard: a press of the pointer has turned it already.
										if (event.detail === 0) {
											put(i, j, !isWarp);
										}
									}}
								/>
							);
						}),
					)}
				</fieldset>
			</Field>

			<VectorField
				label="Repeat"
				labels={["Down", "Across"]}
				hint={
					disabledReason ?? "How many strands down and across the draft is before it comes again."
				}
				disabled={isDisabled}
				min={1}
				max={MOST_OWN_STRANDS}
				value={[columns, rows.length]}
				onChange={([down, across]) =>
					onChange(resizedRows(rows, Math.round(down), Math.round(across)))
				}
			/>

			{!isDisabled && draft && !holdsTogether(draft) && (
				<Hint>A strand here never goes under, or never over, so real cloth would come apart.</Hint>
			)}
		</div>
	);
};

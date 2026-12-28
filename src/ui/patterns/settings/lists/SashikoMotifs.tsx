import { type ReactNode, useState } from "react";

import { motifOf } from "#/doc/patterns/sashiko/motifs";
import {
	dealtAsChosen,
	MOST_MOTIFS,
	MOTIF_OPTIONS,
	MOTIF_SETTINGS,
	newMotif,
	type TChosenMotif,
} from "#/doc/patterns/sashiko/sashikoSettings";
import type { TPatternSettings } from "#/editor/commands/patterns";
import { Button, OwnedFields, Tooltip } from "#/ui/kit";

import { ItemFields, PickList, PickRow, withItem } from "../PickList";
import { inPercent } from "../sharedWords";

import styles from "../PatternSettings.module.css";

/** How large a motif is in its row's picture, in px. */
const SAMPLE_SIZE = 20;

/** Motifs' lines round their middle, each worked out once: a list of them is redrawn as a slider moves. */
const samplePaths = new Map<TChosenMotif["motif"], string>();

const samplePathOf = (id: TChosenMotif["motif"]) => {
	const known = samplePaths.get(id);

	if (known !== undefined) {
		return known;
	}

	const { repeat, lines } = motifOf(id, 1);
	const [u, v] = repeat;
	const steps = [-3, -2, -1, 0, 1, 2, 3];
	const path = steps
		.flatMap((i) => steps.map((j) => [u[0] * i + v[0] * j, u[1] * i + v[1] * j]))
		.flatMap(([x, y]) => lines.map(({ spots }) => spots.map((at) => [at[0] + x, at[1] + y])))
		// Only what the picture shows of it, whichever way it's turned.
		.filter((spots) => spots.some(([x, y]) => Math.hypot(x, y) < 1.4))
		.map(
			(spots) =>
				`M${spots.map((at) => at.map((one) => (one * SAMPLE_SIZE).toFixed(1)).join(" ")).join("L")}`,
		)
		.join("");
	samplePaths.set(id, path);

	return path;
};

/** A chosen motif as its row shows it: in lines instead of stitches, turned as it's sewn. */
const MotifSample = ({ motif, turn }: Pick<TChosenMotif, "motif" | "turn">) => (
	<span className={styles.hotspotChip}>
		<svg className={styles.motifSample} viewBox="-14 -8 28 16" aria-hidden="true">
			<path d={samplePathOf(motif)} transform={`rotate(${turn})`} />
		</svg>
	</span>
);

interface IMotifsProps {
	settings: TPatternSettings;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (motifs: TChosenMotif[]) => void;
}

/** The motifs chosen for the pieces of a patchwork, as a list, and the settings of the one picked. */
export const Motifs = ({ settings, keyOf, onChange }: IMotifsProps) => {
	const { motifs } = settings.sashiko;
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = motifs.find((one) => one.id === pickedId) ?? motifs.at(-1);
	const all = motifs.reduce((sum, one) => sum + one.share, 0);
	const nameOf = (id: string) => MOTIF_OPTIONS.find((one) => one.value === id)?.label ?? id;
	const textOf = ({ motif, share, scale }: TChosenMotif) =>
		[
			nameOf(motif),
			share === 0 ? "never" : `${Math.round((share / all) * 100)}% of pieces`,
			scale === 1 ? "" : `size ${inPercent(scale)}%`,
		]
			.filter(Boolean)
			.join(" · ");
	const isFull = motifs.length >= MOST_MOTIFS;
	const addButton = (
		<Button
			size="sm"
			icon="plus"
			disabled={isFull}
			disabledReason={`${MOST_MOTIFS} motifs at most`}
			onClick={() => {
				const added = newMotif(settings);
				onChange([...motifs, added]);
				setPickedId(added.id);
			}}
		>
			Add motif
		</Button>
	);

	return (
		<PickList
			keywords={motifs.length === 0 ? "motif share size turn" : ""}
			add={
				<>
					{isFull ? (
						addButton
					) : (
						<Tooltip label="Sews the pieces with the motifs you choose, in place of the style's own and those dealt beside it.">
							{addButton}
						</Tooltip>
					)}

					{motifs.length > 0 ? (
						<Button size="sm" icon="reset" onClick={() => onChange([])}>
							Back to dealt
						</Button>
					) : (
						<Tooltip label="Lists the motifs it's dealt now, to take some out or change them. The pieces are dealt out anew.">
							<Button
								size="sm"
								icon="dice"
								onClick={() => {
									const dealt = dealtAsChosen(settings);
									onChange(dealt);
									setPickedId(dealt[0].id);
								}}
							>
								List dealt
							</Button>
						</Tooltip>
					)}
				</>
			}
		>
			{motifs.map((one, place) => (
				<OwnedFields
					key={one.id}
					name={`Motif ${place + 1}`}
					owner={
						<PickRow
							name={`Motif ${place + 1}`}
							sample={<MotifSample motif={one.motif} turn={settings.angle + one.turn} />}
							text={textOf(one)}
							isPicked={one === picked}
							onPick={() => setPickedId(one.id)}
							onRemove={() => onChange(motifs.filter((other) => other !== one))}
						/>
					}
				>
					{one === picked && (
						<ItemFields
							name={`motif ${place + 1}`}
							path="sashiko.motifs"
							item={picked}
							settings={MOTIF_SETTINGS}
							keyOf={keyOf}
							onChange={(next) => onChange(withItem(motifs, next))}
						/>
					)}
				</OwnedFields>
			))}
		</PickList>
	);
};

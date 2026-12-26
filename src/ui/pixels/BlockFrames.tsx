import { changesOf } from "#/doc/pixels/blockFrames";
import type { TPixels, TPlacedBlock } from "#/doc/pixels/schema";
import { fillFrames, hasGap, holdBlocksStill, turnAllRound } from "#/editor/pixels/blocks";
import { addFrame } from "#/editor/pixels/frames";
import { usePixelOptions } from "#/editor/pixels/options";

import { Button, Hint, Section, SegmentedField } from "../kit";

import styles from "./Pixels.module.css";

/** Numbers in words, those in a row as one: "2–5, 8". */
const inRuns = (numbers: readonly number[]) => {
	const runs: [number, number][] = [];
	for (const one of numbers) {
		const last = runs.at(-1);
		if (last && last[1] === one - 1) {
			last[1] = one;
		} else {
			runs.push([one, one]);
		}
	}
	return runs.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(", ");
};

interface IBlockFramesProps {
	pixels: TPixels;
	blocks: readonly TPlacedBlock[];
	/** The frame that shows. */
	frameId: string;
	/** They're 3D, so they can be turned. */
	canTurn: boolean;
}

/** How the picked blocks go from one frame of the picture to the next. */
export const BlockFrames = ({ pixels, blocks, frameId, canTurn }: IBlockFramesProps) => {
	const changesAllFrames = usePixelOptions((s) => s.changesAllFrames);
	const set = usePixelOptions((s) => s.set);
	const { frames } = pixels;
	const at = frames.findIndex(({ id }) => id === frameId);
	const changes = [...new Set(blocks.flatMap((placed) => changesOf(placed, frames)))]
		.filter((i) => i > 0)
		.sort((a, b) => a - b)
		.map((i) => i + 1);
	return (
		<Section
			title="Animate"
			id="pixels.block-frames"
			keywords="frames animation move angle motion"
			summary={changes.length > 0 ? `Changes in ${inRuns(changes)}` : undefined}
		>
			{frames.length < 2 ? (
				<Hint>
					Add a frame, then move, resize or turn the block there. It changes from that frame on.
				</Hint>
			) : (
				<>
					<SegmentedField
						label="Change"
						value={changesAllFrames ? "all" : "one"}
						options={[
							{ value: "one", label: at === 0 ? "This frame" : "From here on" },
							{ value: "all", label: "All frames" },
						]}
						hint="Whether what you change about the block holds from this frame until the next one it's changed in, or goes for every frame."
						onChange={(value) => set({ changesAllFrames: value === "all" })}
					/>

					<Hint>
						{changes.length > 0
							? `Frame ${at + 1} of ${frames.length}. It changes in ${changes.length > 1 ? "frames" : "frame"} ${inRuns(changes)}.`
							: `Frame ${at + 1} of ${frames.length}. It's the same in all of them so far.`}
					</Hint>
				</>
			)}

			<div className={styles.buttons}>
				<Button size="sm" icon="plus" onClick={() => addFrame()}>
					Add frame
				</Button>

				{frames.length > 1 && (
					<>
						<Button
							size="sm"
							icon="distributeH"
							disabled={!hasGap(pixels, blocks, frameId)}
							disabledReason="Change the block in this frame first, with frames between it and the change before"
							onClick={fillFrames}
						>
							Fill in between
						</Button>

						{canTurn && (
							<Button size="sm" icon="rotateCw" onClick={turnAllRound}>
								Turn all the way
							</Button>
						)}

						<Button
							size="sm"
							icon="reset"
							disabled={!blocks.some(({ inFrames = [] }) => inFrames.length > 0)}
							disabledReason="It's the same in every frame"
							onClick={holdBlocksStill}
						>
							Same in all
						</Button>
					</>
				)}
			</div>
		</Section>
	);
};

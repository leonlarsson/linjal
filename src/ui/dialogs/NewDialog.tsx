import { useState } from "react";

import {
	deleteKeptDoc,
	duplicateKeptDoc,
	type IKeptDoc,
	openKeptDoc,
} from "#/editor/keeping/keptDocs";
import { startDoc } from "#/editor/keeping/saving";
import { openDocFromFile } from "#/editor/keeping/savingToFile";
import {
	ARTBOARD_SIZES,
	FIRST_SIZE,
	MAX_SIDE,
	startBlank,
	startFromImport,
	startPattern,
	startPixels,
} from "#/editor/keeping/startingDocs";
import { useEditor } from "#/editor/store/store";
import { sizeWords } from "#/lib/size";
import { timeSince } from "#/lib/timeSince";

import { Dialog, Icon, IconButton, InlineNumber, type TIconName, Tooltip } from "../kit";
import { type ITemplate, TEMPLATES } from "../shell/templates";

import { DocThumbnail } from "./DocThumbnail";
import { SizeGlyph } from "./SizeGlyph";
import { useKeptDocs } from "./useKeptDocs";

import styles from "./NewDialog.module.css";

interface IKeptRowProps {
	kept: IKeptDoc;
	onOpen: () => void;
	/** Called after the list changed, to read it again. */
	onChange: () => void;
}

const KeptRow = ({ kept, onOpen, onChange }: IKeptRowProps) => {
	return (
		<li className={styles.row} data-open={kept.isOpen || undefined}>
			<button type="button" className={styles.rowOpen} onClick={onOpen}>
				<span className={styles.rowThumb}>
					<DocThumbnail docId={kept.id} changedAt={kept.changedAt} />
				</span>

				<span className={styles.rowName}>{kept.name}</span>

				{kept.isOpen && <span className={styles.rowMeta}>Current</span>}

				<span className={`${styles.rowMeta} ${styles.rowSize}`}>{sizeWords(kept)}</span>

				<span className={`${styles.rowMeta} ${styles.rowTime}`}>{timeSince(kept.changedAt)}</span>
			</button>

			<span className={styles.rowActions}>
				<IconButton
					size="sm"
					icon="duplicate"
					label={`Duplicate ${kept.name}`}
					onClick={() => void duplicateKeptDoc(kept).then(onChange)}
				/>

				<IconButton
					size="sm"
					icon="trash"
					label={`Delete ${kept.name}`}
					onClick={() => deleteKeptDoc(kept, onChange)}
				/>
			</span>
		</li>
	);
};

const TemplateCard = ({ template, onPick }: { template: ITemplate; onPick: () => void }) => (
	<Tooltip label={template.description}>
		<button type="button" className={styles.card} onClick={onPick}>
			<span className={styles.cardThumb}>
				<img src={template.picture} alt="" decoding="async" draggable={false} />
			</span>

			<span className={styles.cardName}>{template.name}</span>
		</button>
	</Tooltip>
);

interface IStartFromRowProps {
	icon: TIconName;
	label: string;
	onClick: () => void;
}

const StartFromRow = ({ icon, label, onClick }: IStartFromRowProps) => (
	<button type="button" className={styles.size} onClick={onClick}>
		<span className={styles.sizeGlyph}>
			<Icon name={icon} size={14} />
		</span>

		<span className={styles.sizeName}>{label}</span>
	</button>
);

/** File → New: the ways to start, over the document that's open, which stays as it is. */
export const NewDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "new");
	const setDialog = useEditor((s) => s.setDialog);
	const [size, setSize] = useState(FIRST_SIZE);
	const { kept, read } = useKeptDocs(isOpen);
	const close = () => setDialog(null);

	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => setDialog(open ? "new" : null)}
			title="New document"
			closeLabel="Cancel"
			confirm={{ label: `Create ${sizeWords(size)}`, onConfirm: () => startBlank(size) }}
			wide
		>
			<div className={styles.screen}>
				<section className={`${styles.block} ${styles.blank}`}>
					<h3 className={styles.heading}>Blank</h3>

					<div className={styles.sizes}>
						{ARTBOARD_SIZES.map((preset) => (
							<button
								key={preset.id}
								type="button"
								className={styles.size}
								aria-pressed={preset.width === size.width && preset.height === size.height}
								onClick={() => setSize({ width: preset.width, height: preset.height })}
								onDoubleClick={() => {
									close();
									startBlank(preset);
								}}
							>
								<span className={styles.sizeGlyph}>
									<SizeGlyph size={preset} />
								</span>

								<span className={styles.sizeName}>{preset.name}</span>

								<span className={styles.sizeMeta}>{sizeWords(preset)}</span>
							</button>
						))}
					</div>

					<div className={styles.custom}>
						<InlineNumber
							label="W"
							value={size.width}
							min={1}
							max={MAX_SIDE}
							width={104}
							suffix="px"
							onChange={(width) => setSize({ ...size, width: Math.round(width) })}
						/>

						<InlineNumber
							label="H"
							value={size.height}
							min={1}
							max={MAX_SIDE}
							width={104}
							suffix="px"
							onChange={(height) => setSize({ ...size, height: Math.round(height) })}
						/>
					</div>
				</section>

				<section className={`${styles.block} ${styles.open}`}>
					<h3 className={styles.heading}>Start from</h3>

					<div className={styles.sizes}>
						<StartFromRow icon="grid" label="Pixel art" onClick={() => void startPixels()} />

						<StartFromRow icon="wand" label="Pattern…" onClick={() => startPattern(size)} />

						<StartFromRow
							icon="upload"
							label="Import SVG or PDF…"
							onClick={() => {
								close();
								startFromImport();
							}}
						/>

						<StartFromRow
							icon="folder"
							label="Open file…"
							onClick={() => {
								close();
								void openDocFromFile();
							}}
						/>
					</div>
				</section>

				<section className={`${styles.block} ${styles.templates}`}>
					<h3 className={styles.heading}>Templates</h3>

					<div className={styles.cards}>
						{TEMPLATES.map((template) => (
							<TemplateCard
								key={template.id}
								template={template}
								onPick={() => {
									close();
									void startDoc(template.create(), { isFresh: true });
								}}
							/>
						))}
					</div>
				</section>

				<section className={`${styles.block} ${styles.recent}`}>
					<h3 className={styles.heading}>Recent</h3>

					{kept?.length === 0 && <p className={styles.empty}>No recent documents</p>}

					{kept && kept.length > 0 && (
						<ul className={styles.rows}>
							{kept.map((entry) => (
								<KeptRow
									key={entry.id}
									kept={entry}
									onChange={() => void read()}
									onOpen={() => {
										close();
										void openKeptDoc(entry.id);
									}}
								/>
							))}
						</ul>
					)}
				</section>
			</div>
		</Dialog>
	);
};

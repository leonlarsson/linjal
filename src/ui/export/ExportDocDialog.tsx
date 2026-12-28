import { useRef } from "react";

import type { TDoc } from "#/doc/schema";
import type { TWantedExport } from "#/render/exports/exportFormat";
import { EXPORT_FORMATS } from "#/render/exports/formats";
import { printPdf } from "#/render/exports/printPdf";

import { Dialog, SelectField, SliderField, TabPanel, Tabs } from "../kit";
import { SupportLink } from "../shell/SupportLink";
import { usePrintKey } from "../shell/usePrintKey";

import { AnimationFields } from "./AnimationFields";
import { ExportNotes } from "./ExportNotes";
import { Preview } from "./ExportPreview";
import { exportFactsOf } from "./exportFacts";
import { PlaybackNote } from "./PlaybackNote";
import { PrintFields } from "./PrintFields";
import { PrintFacts, PrintNotes } from "./PrintNotes";
import { PrintPreview, usePrintable } from "./PrintPreview";
import { RealSizeFields } from "./RealSizeFields";
import { useExportChoices } from "./useExportChoices";
import { useExporting } from "./useExporting";

import styles from "./ExportDialog.module.css";

interface IExportDocDialogProps {
	doc: TDoc;
	/** Where the playhead is, which a still export starts on. */
	time: number;
	wants?: TWantedExport;
	onClose: () => void;
}

/**
 * The export dialog for any document: the editor's and a pattern's on the patterns page.
 * So both pick the format, frame rate, size, speed, part of the loop and paper the same way.
 */
export const ExportDocDialog = ({
	doc: whole,
	time: playhead,
	wants,
	onClose,
}: IExportDocDialogProps) => {
	const choices = useExportChoices(whole, playhead, wants);
	const { doc, format, isPrint, print, isRealPng, isTooLarge, time, frame, lastFrame } = choices;
	const { progress, isBusy, stop, make, run, copy, isCopying, isCopied } = useExporting(
		choices,
		onClose,
	);
	const settings = useRef<HTMLDivElement>(null);
	const printable = usePrintable(whole, time, isPrint ? print : null);
	usePrintKey(isBusy ? null : () => choices.setFormatId("pdf"));

	return (
		<Dialog
			open
			wide
			title="Export"
			onOpenChange={(open) => {
				if (open) {
					return;
				}

				if (isBusy) {
					stop();
				} else {
					onClose();
				}
			}}
			confirm={{
				label: isBusy
					? `Exporting… ${Math.floor((progress ?? 0) * 100)}%`
					: `Export ${format.noun}`,
				onConfirm: run,
				disabled: isBusy || choices.isUnavailable || (isRealPng && isTooLarge),
				disabledReason: isRealPng && isTooLarge ? "Too many pixels for a browser" : undefined,
				keepOpen: true,
			}}
			aside={<SupportLink isQuiet />}
			alternative={
				isPrint
					? {
							label: "Print…",
							icon: "printer",
							onClick: () => void make(printPdf),
							disabledReason: isBusy
								? "An export is running"
								: navigator.pdfViewerEnabled === false
									? "This browser can't show a PDF. Export it and print the file."
									: undefined,
						}
					: {
							label: "Copy as PNG",
							icon: "copy",
							onClick: () => void copy(),
							disabledReason: isBusy
								? "An export is running"
								: format.isAnimated
									? "Only a still picture can be copied"
									: isRealPng && isTooLarge
										? "Too many pixels for a browser"
										: undefined,
							isDone: isCopied,
							isBusy: isCopying,
						}
			}
		>
			<Tabs
				value={format.id}
				onChange={choices.setFormatId}
				tabs={EXPORT_FORMATS.map((candidate) => ({
					value: candidate.id,
					label: candidate.label,
					disabled: isBusy && candidate.id !== format.id,
					hint: "An export is running",
				}))}
			>
				<TabPanel value={format.id}>
					<div className={styles.layout}>
						{isPrint ? (
							<PrintPreview printable={printable} name="How it lies on the paper" />
						) : (
							<Preview
								doc={doc}
								isAnimated={format.isAnimated}
								isHeld={isBusy}
								time={time}
								framesPerSecond={choices.rate}
								span={choices.span}
							/>
						)}

						<div className={styles.fields}>
							<div ref={settings} className={styles.settings} inert={isBusy}>
								{isPrint ? (
									<PrintFields doc={whole} settings={print} onChange={choices.setPrint} />
								) : (
									<>
										{(format.id === "png" || format.id === "svg") && (
											<RealSizeFields
												size={choices.realSize}
												drawing={whole}
												hasPixels={format.hasScale}
												onChange={choices.setRealSize}
											/>
										)}

										{format.id !== "svg" && !isRealPng && (
											<SelectField
												label="Scale"
												value={choices.scaleText}
												disabled={!format.hasScale}
												options={choices.scales}
												onChange={choices.setScaleText}
												hint={format.hasScale ? undefined : "Vector formats scale to any size."}
											/>
										)}
									</>
								)}

								{!format.isAnimated && (
									<SliderField
										label="Frame"
										value={frame}
										min={0}
										max={lastFrame}
										step={1}
										disabled={lastFrame === 0}
										onChange={(value) => choices.setFrame(Math.round(value))}
									/>
								)}

								{format.isAnimated && <AnimationFields choices={choices} />}

								<PlaybackNote choices={choices} settings={settings} />

								{isPrint && printable && <PrintNotes printable={printable} settings={print} />}

								<ExportNotes choices={choices} />
							</div>

							<div
								className={styles.progress}
								role="progressbar"
								aria-label="Export progress"
								aria-valuemin={0}
								aria-valuemax={100}
								aria-valuenow={Math.round((progress ?? 0) * 100)}
								data-busy={isBusy || undefined}
							>
								<div
									className={styles.progressBar}
									style={{ width: `${(progress ?? 0) * 100}%` }}
								/>
							</div>

							<ul className={styles.facts}>
								{exportFactsOf(choices).map((fact) => (
									<li key={fact}>{fact}</li>
								))}

								{isPrint && printable && <PrintFacts printable={printable} settings={print} />}
							</ul>
						</div>
					</div>
				</TabPanel>
			</Tabs>
		</Dialog>
	);
};

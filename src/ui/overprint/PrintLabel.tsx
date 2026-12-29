import { useEffect, useRef } from "react";

import { savedSizeOf, type TOverprint } from "#/doc/print/overprint";
import { hidesSvg } from "#/doc/svg/hidesSvg";
import { inksSaidOf } from "#/editor/overprint/inks";
import { nameOfOverprint } from "#/editor/overprint/offeredPrints";
import { framedPrint } from "#/editor/overprint/sheets";
import { fitsInCanvas } from "#/render/exports/canvasLimits";

import { BigButton, Button, LabeledSwitch } from "../kit";
import { useMediaQuery } from "../shell/useMediaQuery";

import { AnotherTooltip } from "./AnotherTooltip";
import { InkCircles } from "./InkCircles";
import type { TPrintStage } from "./PrintStage";
import { docToSave, usePrintSaving } from "./usePrintSaving";

import styles from "./PrintLabel.module.css";

interface IPrintLabelProps {
	print: TOverprint;
	stage: TPrintStage;
	downCount: number;
	onChange: (print: TOverprint) => void;
	onChangeIt: () => void;
	isAnyHeld: boolean;
	onAnother: () => void;
}

/** Beside the print on the wall, as in a gallery: what it is, what it's made with, and a way to have it. */
export const PrintLabel = ({
	print,
	stage,
	downCount,
	onChange,
	onChangeIt,
	isAnyHeld,
	onAnother,
}: IPrintLabelProps) => {
	const { save, making, isDone } = usePrintSaving(print);
	const main = useRef<HTMLButtonElement>(null);
	const isOnWall = stage === "wall";
	const isLow = useMediaQuery("(max-height: 600px)");
	const other = { variant: "ghost", size: isLow ? "md" : "lg", block: !isLow } as const;
	useEffect(() => {
		if (isOnWall) {
			main.current?.focus({ preventScroll: true });
		}
	}, [isOnWall]);
	const hasSvg = isOnWall && !hidesSvg(docToSave(print));
	const { width, height } = savedSizeOf(print);
	const scale = fitsInCanvas(width * 2, height * 2) ? 2 : 1;

	return (
		<section
			className={styles.label}
			data-stage={stage}
			aria-label="Finished print"
			aria-hidden={stage === "table"}
			inert={!isOnWall}
		>
			<div className={styles.inks}>
				<InkCircles print={print} downCount={downCount} />
			</div>

			<div className={styles.words}>
				<div className={styles.about}>
					<h2>{nameOfOverprint(print)}</h2>

					<p>
						{inksSaidOf(print)}

						<br />

						{`${width * scale} × ${height * scale} px`}
					</p>
				</div>

				<div className={styles.frame}>
					<LabeledSwitch
						label="Save with frame"
						checked={print.frames.length > 0}
						onChange={(isFramed) => onChange(framedPrint(print, isFramed))}
					/>
				</div>

				<div className={styles.save}>
					<BigButton ref={main} isBusy={making === "png"} onClick={() => void save("png", scale)}>
						{making === "png" ? "Making it…" : isDone("png") ? "Saved" : "Save"}
					</BigButton>
				</div>

				<div className={styles.others}>
					{hasSvg && (
						<Button {...other} isBusy={making === "svg"} onClick={() => void save("svg")}>
							As SVG
						</Button>
					)}

					<Button {...other} onClick={onChangeIt}>
						Change it
					</Button>

					<AnotherTooltip isAnyHeld={isAnyHeld}>
						<Button {...other} onClick={onAnother}>
							Another
						</Button>
					</AnotherTooltip>
				</div>
			</div>
		</section>
	);
};

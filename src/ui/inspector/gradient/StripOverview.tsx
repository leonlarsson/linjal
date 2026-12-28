import { useRef } from "react";

import styles from "./GradientEditor.module.css";

interface IStripOverviewProps {
	background: string;
	start: number;
	span: number;
	onPan: (offset: number) => void;
}

/** The whole gradient, with a window on it that's dragged to look at another part. */
export const StripOverview = ({ background, start, span, onPan }: IStripOverviewProps) => {
	const bar = useRef<HTMLDivElement>(null);
	const offsetAt = (clientX: number) => {
		const rect = bar.current?.getBoundingClientRect();

		return rect && rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
	};

	return (
		<div
			ref={bar}
			className={styles.overview}
			style={{ background }}
			onPointerDown={(event) => {
				event.currentTarget.setPointerCapture(event.pointerId);
				onPan(offsetAt(event.clientX));
			}}
			onPointerMove={(event) => {
				if (event.currentTarget.hasPointerCapture(event.pointerId)) {
					onPan(offsetAt(event.clientX));
				}
			}}
		>
			<span
				className={styles.window}
				data-whole={span >= 0.999 || undefined}
				style={{ left: `${start * 100}%`, width: `${span * 100}%` }}
			/>
		</div>
	);
};

import { type CSSProperties, type MouseEvent, type RefObject, useEffect, useRef } from "react";

import { useKeepsFocus } from "#/ui/kit";

import { percentOf } from "./percentOf";
import type { TPickedStops } from "./usePickedStops";

import styles from "./GradientEditor.module.css";

/** Scrolls the list itself to a row: scrolling the row into view would move the dialog too. */
const scrollToRow = ({ current: box }: RefObject<HTMLDivElement | null>, stop: number) => {
	const row = box?.querySelector<HTMLElement>(`[data-row="${stop}"]`);

	if (!box || !row) {
		return;
	}

	const bottom = row.offsetTop + row.offsetHeight;

	if (row.offsetTop < box.scrollTop) {
		box.scrollTop = row.offsetTop;
	} else if (bottom > box.scrollTop + box.clientHeight) {
		box.scrollTop = bottom - box.clientHeight;
	}
};

/** Every stop in order, picked here with the mouse or the keyboard. */
export const StopList = ({
	picks: { stops, primary, pickedSet, pickedList, order, rank, pick },
}: {
	picks: TPickedStops;
}) => {
	const list = useRef<HTMLDivElement>(null);
	useKeepsFocus(list, "[data-row]");
	const primaryOffset = stops[primary]?.offset ?? 0;
	useEffect(() => scrollToRow(list, primary), [primary, primaryOffset]);

	const press = (stop: number, at: number, event: MouseEvent) => {
		if (event.shiftKey) {
			const [from, to] = [rank, at].sort((x, y) => x - y);
			pick([...new Set([...pickedList, ...order.slice(from, to + 1)])], stop);
		} else if (event.ctrlKey || event.metaKey) {
			const others = pickedList.filter((other) => other !== stop);
			const isLetGo = pickedSet.has(stop) && others.length > 0;
			pick(isLetGo ? others : [...pickedList, stop], isLetGo ? others[0] : stop);
		} else {
			pick([stop], stop);
		}
	};

	return (
		<div className={styles.listColumn}>
			<div className={styles.listHeader}>
				<span>
					{stops.length} stops{pickedSet.size > 1 ? `, ${pickedSet.size} picked` : ""}
				</span>
			</div>

			<div ref={list} className={styles.list}>
				{order.map((i, r) => (
					<button
						key={i}
						type="button"
						className={styles.row}
						data-row={i}
						aria-label={`Stop ${r + 1} ${stops[i].color} ${percentOf(stops[i].offset)}`}
						aria-pressed={pickedSet.has(i)}
						data-picked={pickedSet.has(i) || undefined}
						data-primary={i === primary || undefined}
						onClick={(event) => press(i, r, event)}
					>
						<span className={styles.rowNumber}>{r + 1}</span>

						<span
							className={styles.rowSwatch}
							style={{ "--stop-color": stops[i].color } as CSSProperties}
						/>

						<span className={styles.rowColor}>{stops[i].color}</span>

						<span className={styles.rowOffset}>{percentOf(stops[i].offset)}</span>
					</button>
				))}
			</div>
		</div>
	);
};

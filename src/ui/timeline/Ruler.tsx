import { useEditor } from "#/editor/store/store";

import { useNarrowLayout } from "../shell/useMediaQuery";

import { shareOf } from "./timelineRows";

import styles from "./Timeline.module.css";

const labelStepOf = (frameCount: number, framesPerSecond: number) => {
	const steps = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60]
		.map((seconds) => seconds * framesPerSecond)
		.filter((frames) => Number.isInteger(frames) && frames >= 1);

	return steps.find((frames) => frameCount / frames <= 12) ?? steps[steps.length - 1] ?? 1;
};

export const Ruler = () => {
	const duration = useEditor((s) => s.doc.animation.duration);
	const framesPerSecond = useEditor((s) => s.doc.animation.framesPerSecond);
	const frameCount = Math.max(Math.round(duration * framesPerSecond), 1);
	const isNarrow = useNarrowLayout();
	const labelEvery = labelStepOf(frameCount, framesPerSecond) * (isNarrow ? 4 : 1);
	// About a hundred ticks at most, however long the loop, on a step the numbers fall on.
	let step = 1;

	while (frameCount / step > 100 || labelEvery % step !== 0) {
		step += 1;
	}

	const ticks: number[] = [];

	for (let frame = 0; frame <= frameCount; frame += step) {
		ticks.push(frame);
	}

	return (
		<>
			{ticks.map((frame) => (
				<span
					key={frame}
					className={styles.tick}
					data-second={frame % framesPerSecond === 0 || undefined}
					data-labelled={frame % labelEvery === 0 || undefined}
					data-last={frame + labelEvery > frameCount || undefined}
					style={shareOf(frame / framesPerSecond, duration)}
				>
					{frame % labelEvery === 0 && <span className={styles.tickLabel}>{frame}</span>}
				</span>
			))}
		</>
	);
};

export const Playhead = () => {
	const time = useEditor((s) => s.time);
	const duration = useEditor((s) => s.doc.animation.duration);

	return <div className={styles.playhead} style={shareOf(time, duration)} />;
};

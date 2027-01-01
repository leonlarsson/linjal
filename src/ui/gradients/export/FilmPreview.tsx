import { useEffect, useRef, useState } from "react";

import { playedSecondsOf } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import type { ITimeLapse } from "#/editor/gradients/timeLapse";
import { prefersCalm } from "#/lib/calm";
import type { ISize } from "#/lib/size";
import { createFilm, type ISongPart } from "#/render/gradients/gradientFilm";
import { gradientStudio } from "#/render/gradients/gradientStudio";
import { bringPatternMaps } from "#/render/gradients/patternMaps";

import { PreviewPause } from "../../export/PreviewPause";

interface IFilmPreviewProps {
	gradient: TGradient;
	/** The part of a song it moves to, in place of its loop. */
	part?: ISongPart;
	/** How it was made, in place of its loop alone. */
	lapse?: ITimeLapse | null;
	framesPerSecond: number;
	size: ISize;
	/** Stays on the frame it's at: while exporting, every frame it drew would slow that down. */
	isHeld: boolean;
}

/** A gradient's film as its file will have it, frame by frame, over and over. */
export const FilmPreview = ({
	gradient,
	part,
	lapse,
	framesPerSecond,
	size: { width, height },
	isHeld,
}: IFilmPreviewProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const [isPaused, setIsPaused] = useState(prefersCalm);
	/** How far into the playing it is, in ms, kept while it's paused. */
	const played = useRef(0);
	const seconds = lapse?.seconds ?? part?.seconds ?? playedSecondsOf(gradient);
	useEffect(() => {
		const context = canvas.current?.getContext("2d");

		if (!context || isHeld) {
			return;
		}

		const film = createFilm(gradient, part, lapse);
		const count = Math.max(Math.round(seconds * framesPerSecond), 1);
		const started = performance.now() - played.current;
		let shown = -1;
		let request = 0;
		let isOff = false;
		const tick = () => {
			if (!isPaused) {
				played.current = performance.now() - started;
			}

			const frame = Math.floor((played.current / 1000) * framesPerSecond) % count;
			const engine = frame === shown ? null : gradientStudio();

			if (engine && film.draw(engine, frame / framesPerSecond, { width, height, waits: false })) {
				context.drawImage(engine.canvas, 0, 0);
				shown = frame;
			}

			if (!isPaused || shown < 0) {
				request = requestAnimationFrame(tick);
			}
		};
		const maps = [gradient, ...(lapse ? [lapse.made] : [])].map((one) =>
			bringPatternMaps(one, { width, height }),
		);
		void Promise.all(maps).then(() => {
			if (!isOff) {
				tick();
			}
		});

		return () => {
			isOff = true;
			cancelAnimationFrame(request);
		};
	}, [gradient, part, lapse, seconds, framesPerSecond, width, height, isHeld, isPaused]);

	return (
		<>
			<canvas ref={canvas} width={width} height={height} />

			{!isHeld && <PreviewPause isPaused={isPaused} onChange={setIsPaused} />}
		</>
	);
};

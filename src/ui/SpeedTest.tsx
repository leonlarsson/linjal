import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
	EXAMPLE_SIZE,
	type IPatternExample,
	MOVING_EXAMPLES,
	pictureOfExample,
} from "#/editor/patternExamples";
import type { TMatrix } from "#/lib/math";
import { spareCanvas } from "#/render/drawCanvas";
import { drawPlaying } from "#/render/gpu/drawPlaying";
import { cardNameOf } from "#/render/gpu/play";
import { type IDrawnFrame, playLog, type TPlayedBy } from "#/render/playLog";
import { usePatternList } from "#/render/usePatternList";

import { Button, useDone } from "./kit";
import { usePatternPlayback } from "./usePatternPlayback";

import styles from "./SpeedTest.module.css";

/** Heavy each in its own way: outlines, fine lines, clipped threads, added light, characters. */
const TESTED = ["lamplight", "lotus", "loom", "full-heart", "goldwork", "campfire", "groundswell"];

const WAYS: TPlayedBy[] = ["canvas", "card"];
/** For how many seconds each way plays. */
const PLAYED_SECONDS = 8;

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const meanOf = (all: number[]) => all.reduce((sum, one) => sum + one, 0) / Math.max(all.length, 1);

interface IRun {
	example: IPatternExample;
	by: TPlayedBy;
}

interface IRunProps {
	example: IPatternExample;
	by: TPlayedBy;
	onDone: (line: string) => void;
}

const Run = ({ example, by, onDone }: IRunProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const { shownPicture, loop, setPlaying } = usePatternPlayback(picture);
	const list = usePatternList(shownPicture, loop, { waits: true });
	useLayoutEffect(() => {
		const shown = canvas.current;
		const ctx = shown?.getContext("2d");
		if (shown && ctx && list) {
			const scale = shown.width / list.width;
			const view: TMatrix = [scale, 0, 0, scale, 0, 0];
			drawPlaying(ctx, list, view);
		}
	}, [list]);

	const isReady = list !== null;
	useEffect(() => {
		if (!isReady) {
			return;
		}
		let isLeft = false;
		let asked = 0;
		const measure = async () => {
			setPlaying(true);
			playLog.drawn = [];
			const gaps: number[] = [];
			const newBySecond: number[] = [];
			let last = performance.now();
			const tick = (now: number) => {
				gaps.push(now - last);
				last = now;
				asked = requestAnimationFrame(tick);
			};
			asked = requestAnimationFrame(tick);
			const since = performance.now();
			let before = 0;
			for (let second = 0; second < PLAYED_SECONDS; second++) {
				await pause(1000);
				newBySecond.push(playLog.drawn.length - before);
				before = playLog.drawn.length;
			}
			cancelAnimationFrame(asked);
			if (isLeft) {
				return;
			}
			const seconds = (performance.now() - since) / 1000;
			const drawn: IDrawnFrame[] = playLog.drawn;
			const slowest = gaps.sort((a, b) => b - a).slice(0, 5);
			const { ms, stride, workers, kept, bytes } = playLog.making;
			const isCanvasInstead = by === "card" && drawn.some((one) => one.by !== "card");
			onDone(
				[
					`${example.id} ${by}${isCanvasInstead ? ` (NOT: ${playLog.whyNotCard})` : ""}`,
					`new each second ${newBySecond.join(" ")}`,
					`page ${(gaps.length / seconds).toFixed(0)}/s`,
					`longest ${slowest.map((gap) => gap.toFixed(0)).join(" ")}`,
					`page work ${meanOf(drawn.map((one) => one.took)).toFixed(1)}`,
					`making ${ms.toFixed(0)} x${workers} every ${stride}`,
					`kept ${kept}, ${(bytes / 2 ** 20).toFixed(0)} MB`,
				].join(" | "),
			);
		};
		void measure();
		return () => {
			isLeft = true;
			cancelAnimationFrame(asked);
		};
	}, [isReady]);

	const sharpness = window.devicePixelRatio;
	const width = Math.min(window.innerWidth - 48, (window.innerHeight - 140) * (16 / 9));
	const height = (width * EXAMPLE_SIZE.height) / EXAMPLE_SIZE.width;
	return (
		<div>
			<canvas
				ref={canvas}
				width={Math.round(width * sharpness)}
				height={Math.round(height * sharpness)}
				style={{ width, height }}
			/>
		</div>
	);
};

/** What this computer and browser are, as far as drawing goes: nothing that says whose it is. */
const aboutComputer = () => {
	const gl = spareCanvas().getContext("webgl2");
	const card = gl ? cardNameOf(gl) : "none";
	gl?.getExtension("WEBGL_lose_context")?.loseContext();
	const { hardwareConcurrency, userAgent } = navigator;
	return [
		`card: ${card}`,
		`browser: ${userAgent}`,
		`cores ${hardwareConcurrency}, window ${window.innerWidth} x ${window.innerHeight} at ${window.devicePixelRatio}`,
		"times in ms",
	];
};

/**
 * Plays heavy examples one after another, each drawn by the canvas and then by the graphics card,
 * and says what every step takes on this computer: what a look at it can't tell apart.
 */
export const SpeedTest = () => {
	const runs = useMemo<IRun[]>(
		() =>
			TESTED.flatMap((id) => MOVING_EXAMPLES.filter((one) => one.id === id)).flatMap((example) =>
				WAYS.map((by) => ({ example, by })),
			),
		[],
	);
	const [at, setAt] = useState<number | null>(null);
	const [lines, setLines] = useState<string[]>([]);
	const { isDone, markDone } = useDone();
	const isRunning = at !== null && at < runs.length;
	useEffect(() => {
		playLog.isOn = isRunning;
		return () => {
			playLog.isOn = false;
			playLog.wanted = null;
		};
	}, [isRunning]);
	/** Begins a run: what's to draw is said first, as its frames are made for that. */
	const begin = (run: number) => {
		playLog.wanted = runs[run]?.by ?? null;
		setAt(run);
	};
	useEffect(() => {
		const note = () => {
			if (document.hidden && playLog.isOn) {
				setLines((all) => [...all, "(the tab was hidden here, so what's around this is off)"]);
			}
		};
		document.addEventListener("visibilitychange", note);
		return () => document.removeEventListener("visibilitychange", note);
	}, []);
	const result = lines.join("\n");
	return (
		<main className={styles.page}>
			<h1 className={styles.title}>Speed test</h1>

			<div className={styles.row}>
				<Button
					variant="primary"
					disabled={isRunning}
					onClick={() => {
						setLines(aboutComputer());
						begin(0);
					}}
				>
					Start
				</Button>

				<Button
					disabled={isRunning || lines.length === 0}
					isDone={isDone()}
					onClick={async () => {
						await navigator.clipboard.writeText(result);
						markDone();
					}}
				>
					Copy result
				</Button>

				<span>
					{isRunning
						? `${at + 1} of ${runs.length}: ${runs[at].example.name}. Keep this tab in front.`
						: lines.length > 0
							? "Done."
							: "Takes about two and a half minutes. Keep this tab in front."}
				</span>
			</div>

			{isRunning ? (
				<div className={styles.stage}>
					<Run
						key={at}
						{...runs[at]}
						onDone={(line) => {
							setLines((all) => [...all, line]);
							begin(at + 1);
						}}
					/>
				</div>
			) : (
				lines.length > 0 && <pre className={styles.result}>{result}</pre>
			)}
		</main>
	);
};

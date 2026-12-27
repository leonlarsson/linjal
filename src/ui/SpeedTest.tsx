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
/** How long each way plays, and how many times a frame is drawn to say what one costs. */
const PLAYED_MS = 5000;
const DRAWS = 6;

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const meanOf = (all: number[]) => all.reduce((sum, one) => sum + one, 0) / Math.max(all.length, 1);

/** Waits until all that was drawn on a canvas is there: a pixel of it can't be read before. */
const settled = (canvas: HTMLCanvasElement) => {
	const probe = spareCanvas();
	probe.width = 1;
	probe.height = 1;
	const ctx = probe.getContext("2d");
	ctx?.drawImage(canvas, 0, 0, 1, 1);
	ctx?.getImageData(0, 0, 1, 1);
};

interface IRunProps {
	example: IPatternExample;
	onDone: (lines: string[]) => void;
}

const Run = ({ example, onDone }: IRunProps) => {
	const box = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const { shownPicture, loop, setPlaying } = usePatternPlayback(picture);
	const list = usePatternList(shownPicture, loop, { waits: true });
	const latest = useRef(list);

	const draw = (of: typeof list) => {
		const shown = canvas.current;
		const ctx = shown?.getContext("2d");
		if (shown && ctx && of) {
			const scale = shown.width / of.width;
			const view: TMatrix = [scale, 0, 0, scale, 0, 0];
			drawPlaying(ctx, of, view);
		}
	};
	useLayoutEffect(() => {
		latest.current = list;
		draw(list);
	}, [list]);

	const isReady = list !== null;
	useEffect(() => {
		const shown = canvas.current;
		if (!isReady || !shown) {
			return;
		}
		let isLeft = false;
		let asked = 0;
		const measure = async () => {
			const lines: string[] = [];
			setPlaying(true);
			for (const by of WAYS) {
				playLog.wanted = by;
				playLog.drawn = [];
				const gaps: number[] = [];
				let last = performance.now();
				const tick = (now: number) => {
					gaps.push(now - last);
					last = now;
					asked = requestAnimationFrame(tick);
				};
				asked = requestAnimationFrame(tick);
				const since = performance.now();
				await pause(PLAYED_MS);
				cancelAnimationFrame(asked);
				if (isLeft) {
					return;
				}
				const seconds = (performance.now() - since) / 1000;
				const drawn: IDrawnFrame[] = playLog.drawn;
				const slowest = gaps.sort((a, b) => b - a).slice(0, 5);
				const { ms, stride, workers, kept, bytes } = playLog.making;
				lines.push(
					[
						`${example.id} ${by}${by === "card" && drawn.some((one) => one.by !== "card") ? ` (NOT: ${playLog.whyNotCard})` : ""}`,
						`new ${(drawn.length / seconds).toFixed(0)}/s`,
						`page ${(gaps.length / seconds).toFixed(0)}/s`,
						`longest ${slowest.map((gap) => gap.toFixed(0)).join(" ")}`,
						`page work ${meanOf(drawn.map((one) => one.took)).toFixed(1)} (encoding ${meanOf(drawn.map((one) => one.encoding)).toFixed(1)})`,
						`making ${ms.toFixed(0)} x${workers} every ${stride}`,
						`kept ${kept}, ${(bytes / 2 ** 20).toFixed(0)} MB`,
					].join(" | "),
				);
			}
			setPlaying(false);
			await pause(400);
			for (const by of WAYS) {
				playLog.wanted = by;
				draw(latest.current);
				settled(shown);
				const since = performance.now();
				for (let i = 0; i < DRAWS; i++) {
					draw(latest.current);
				}
				settled(shown);
				lines.push(
					`${example.id} ${by} | whole frame ${((performance.now() - since) / DRAWS).toFixed(1)}`,
				);
				await pause(50);
			}
			if (!isLeft) {
				onDone(lines);
			}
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
		<div ref={box}>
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
	const examples = useMemo(
		() => TESTED.flatMap((id) => MOVING_EXAMPLES.filter((one) => one.id === id)),
		[],
	);
	const [at, setAt] = useState<number | null>(null);
	const [lines, setLines] = useState<string[]>([]);
	const { isDone, markDone } = useDone();
	const isRunning = at !== null && at < examples.length;
	useEffect(() => {
		playLog.isOn = isRunning;
		return () => {
			playLog.isOn = false;
			playLog.wanted = null;
		};
	}, [isRunning]);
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
						setAt(0);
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
						? `${at + 1} of ${examples.length}: ${examples[at].name}. Keep this tab in front.`
						: lines.length > 0
							? "Done."
							: "Takes about a minute and a half. Keep this tab in front."}
				</span>
			</div>

			{isRunning ? (
				<div className={styles.stage}>
					<Run
						key={examples[at].id}
						example={examples[at]}
						onDone={(more) => {
							setLines((all) => [...all, ...more]);
							setAt(at + 1);
						}}
					/>
				</div>
			) : (
				lines.length > 0 && <pre className={styles.result}>{result}</pre>
			)}
		</main>
	);
};

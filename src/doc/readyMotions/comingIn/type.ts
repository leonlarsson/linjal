import { mainColorOf } from "#/doc/look/paint/paintToCss";
import { newShape, polylineShape } from "#/doc/makers";

import { paintsOf } from "../paints";
import { type IPart } from "../parts";
import { type IReadyMotion } from "../types";

import { cornersOf } from "./parts";

export const TYPE: IReadyMotion = {
	id: "type",
	name: "Type",
	family: "in",
	hint: "Typed out letter by letter behind a blinking cursor, then deleted.",
	length: 1.6,
	turnShare: 0,
	waitsShare: 0,
	order: "leftToRight",
	cutsWords: true,
	whyOff: (stage) => (stage.inRow ? null : "Needs letters or parts that stand in a row."),
	make: (stage) => {
		const typed = stage.parts.filter((part) => part.on === null);
		const order = [...typed].sort((a, b) => a.turn - b.turn);
		const hostOf = (part: IPart): IPart => (part.on ? hostOf(part.on) : part);
		const { box } = stage;
		const height = box.maxY - box.minY;
		const wide = Math.max(height * 0.07, 2);
		const gap = wide * 0.9;
		const atStart = order[0].box.minX;
		const isBackwards = stage.order === "rightToLeft";
		const after = (part: IPart) => (isBackwards ? part.box.minX - gap - wide : part.box.maxX + gap);
		// Fingers don't keep time: each key comes a little early or late.
		const beat = (i: number, count: number, who: IPart) =>
			Math.min((i + 0.5 + (stage.chance(who, "beat") - 0.5) * 0.55) / count, 0.98);
		const lead = stage.inLength * 0.16;
		const comes = order.map(
			(part, i) => stage.start + lead + beat(i, order.length, part) * (stage.inLength - lead),
		);
		const goes = order.map(
			(_, i) =>
				stage.outStart + stage.outLength * (0.1 + 0.75 * ((order.length - i) / order.length)),
		);

		for (const part of stage.parts) {
			const i = order.indexOf(hostOf(part));
			stage.pose(part, [
				{ at: stage.start, opacity: 0, ease: "hold" },
				{ at: comes[i], opacity: 1, ease: "hold" },
				...(stage.goesOut ? [{ at: goes[i], opacity: 0, ease: "hold" as const }] : []),
			]);
		}

		const last = stage.parts[stage.parts.length - 1];
		const cursor = stage.addShape(
			polylineShape(
				cornersOf({
					minX: 0,
					maxX: wide,
					minY: box.minY - height * 0.06,
					maxY: box.maxY + height * 0.06,
				}),
				true,
				{
					name: "Cursor",
					fill: { kind: "solid", color: colorOfPart(order[order.length - 1]) },
					stroke: { ...newShape().stroke, enabled: false },
				},
			),
			last.shapes[last.shapes.length - 1],
		);
		const home = isBackwards ? order[0].box.maxX - wide : atStart;
		stage.setting(cursor.id, "transform.x", [
			{ at: stage.start, value: home, ease: "hold" },
			...order.map((part, i) => ({ at: comes[i], value: after(part), ease: "hold" as const })),
			...(stage.goesOut
				? order
						.map((_, i) => ({
							at: goes[i],
							value: i === 0 ? home : after(order[i - 1]),
							ease: "hold" as const,
						}))
						.reverse()
				: []),
		]);
		const typedBy = Math.max(...comes);
		const blink = 0.5;
		const until = stage.goesOut ? stage.outStart : typedBy + blink * 4;
		const blinks: number[] = [];

		for (let at = typedBy + blink; at < until - 0.1; at += blink) {
			blinks.push(at);
		}

		stage.setting(cursor.id, "opacity", [
			{ at: stage.start, value: 1, ease: "hold" },
			...blinks.map((at, i) => ({ at, value: i % 2 === 0 ? 0 : 1, ease: "hold" as const })),
			...(stage.goesOut
				? [
						{ at: until, value: 1, ease: "hold" as const },
						{ at: stage.outStart + stage.outLength, value: 0 },
					]
				: [{ at: until, value: 0 }]),
		]);
	},
};

const colorOfPart = (part: IPart) => {
	const slot = part.shapes.flatMap(paintsOf)[0];

	return slot ? mainColorOf(slot.paint) : "#ffffff";
};

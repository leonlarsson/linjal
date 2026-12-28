import { type IBounds, unionBounds } from "#/lib/math";

import { type IPart } from "../parts";
import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

import { cornersOf, leaning } from "./parts";

/** Parts of about one height side by side, as a line of letters: they share the line they stand on. */
const rowsOf = (parts: IPart[]): { parts: IPart[]; box: IBounds }[] => {
	const rows: { parts: IPart[]; box: IBounds }[] = [];

	for (const part of [...parts].sort((a, b) => b.height - a.height)) {
		const row = rows.find((row) => {
			const { box } = row;
			const height = box.maxY - box.minY;
			const shared = Math.min(box.maxY, part.box.maxY) - Math.max(box.minY, part.box.minY);

			return (
				shared > 0.6 * part.height &&
				height < 3 * part.height &&
				row.parts.every(
					(other) =>
						Math.min(other.box.maxX, part.box.maxX) - Math.max(other.box.minX, part.box.minX) <
						0.3 * Math.min(other.width, part.width),
				)
			);
		});

		if (row) {
			row.parts.push(part);
			row.box = unionBounds(row.box, part.box);
		} else {
			rows.push({ parts: [part], box: part.box });
		}
	}

	return rows;
};

export const RISE: IReadyMotion = {
	id: "rise",
	name: "Rise",
	family: "in",
	hint: "Comes up from behind the line it stands on, and leaves over the top.",
	length: 1.3,
	turnShare: 0.6,
	order: null,
	cutsWords: true,
	make: (stage) => {
		for (const part of stage.parts.filter(stage.rides)) {
			const { at, span } = stage.comesIn(part);
			stage.pose(part, [
				{ at, scale: 0, ease: EASE.arrive },
				{ at: at + span, scale: 1 },
			]);

			if (stage.goesOut) {
				const out = stage.goesOutAt(part);
				stage.pose(part, [
					{ at: out.at, scale: 1, ease: EASE.leave },
					{ at: out.at + out.span, scale: 0 },
				]);
			}
		}

		for (const { parts, box } of rowsOf(stage.parts.filter((part) => !stage.rides(part)))) {
			const height = box.maxY - box.minY;
			const pad =
				Math.max(height * 0.02, stage.size * 0.008) + (stage.isJoined ? stage.size * 0.03 : 0);
			const open = height * 2 + stage.size * 0.4;
			const masks = stage.hideOutside(
				parts,
				cornersOf({
					minX: box.minX - stage.size,
					maxX: box.maxX + stage.size,
					minY: box.minY - pad - open,
					maxY: box.maxY + pad,
				}),
				"Rise",
			);
			const inPlace = stage.start + stage.inLength;
			const rests = stage.goesOut ? stage.outStart - inPlace : Number.POSITIVE_INFINITY;
			const slide = 0.3;

			for (const { id } of masks) {
				stage.setting(id, "transform.y", [
					{ at: inPlace, value: 0, ease: EASE.swing },
					...(rests > slide * 2
						? [{ at: inPlace + slide, value: open / 2, ease: "linear" as const }]
						: []),
					...(stage.goesOut && rests > slide * 2
						? [{ at: stage.outStart - slide, value: open / 2, ease: EASE.swing }]
						: []),
					...(stage.goesOut ? [{ at: stage.outStart, value: open }] : []),
				]);
			}

			for (const part of parts) {
				const lean = 9 * leaning(part) * stage.amount;
				const reach =
					height +
					pad * 3 +
					(Math.sin((lean * Math.PI) / 180) * (part.box.maxX - part.box.minX)) / 2;
				const { at, span } = stage.comesIn(part);
				stage.pose(
					part,
					[
						{ at, y: reach, rotation: lean, ease: EASE.arrive },
						{ at: at + span, y: 0, rotation: 0 },
					],
					part.middle,
				);

				if (stage.goesOut) {
					const out = stage.goesOutAt(part);
					stage.pose(
						part,
						[
							{ at: out.at, y: 0, rotation: 0, ease: EASE.leave },
							{ at: out.at + out.span, y: -reach, rotation: -lean * 0.5 },
						],
						part.middle,
					);
				}
			}
		}
	},
};

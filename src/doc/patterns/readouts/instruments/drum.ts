import { mod, seededRandom, TAU } from "#/lib/math";

import { count, fixed, type IInstrument, padded, spanOf, swaying } from "../instrumentParts";

export const DRUM: IInstrument = {
	title: "TREMOR DRUM",
	code: "TD",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const rows = count(6, 22, detail);
		const tall = box.height / rows;
		const quakes = Array.from({ length: 2 + Math.floor(random() * 3) }, () => ({
			at: random() * rows,
			size: 0.4 + random(),
		}));
		let strongest = 0;

		for (let row = 0; row < rows; row++) {
			const y = box.y + (row + 0.5) * tall;
			const fine = swaying(random, 6, 6);
			const [often, from] = [38 + random() * 22, random() * TAU];
			const sizeAt = (across: number) => {
				// The paper runs on under the pen, so each tremor goes along its row and down to the next.
				const now = mod(row + across - time * rows, rows);

				return quakes.reduce((sum, { at, size }) => {
					const since = mod(now - at, rows);

					return (
						sum + (since < 1.4 ? size * (1 - Math.exp(-since * 60)) * Math.exp(-since * 4.5) : 0)
					);
				}, 0.035);
			};
			const isLoud = sizeAt(0.5) > 0.4 || sizeAt(0.2) > 0.4;
			pen.line(
				spanOf(0, 1, 260, (across) => {
					const size = sizeAt(across);
					strongest = Math.max(strongest, size);

					return [
						box.x + box.width * across,
						y + Math.sin(across * often * TAU + from + fine(across, time) * 2) * size * tall * 1.5,
					];
				}),
				{ color: accentShare > 0 && isLoud ? inks.accent : inks.ink, width: thin },
			);
			pen.line([], { color: inks.accent, width: thin });
		}

		return [
			{ label: "HOURS", value: String(rows) },
			{ label: "EVENTS", value: padded(quakes.length, 2) },
			{ label: "STRONGEST", value: fixed(strongest * 4, 1), isLive: true },
		];
	},
};

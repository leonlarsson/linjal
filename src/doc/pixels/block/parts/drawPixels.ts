import { colorOfText } from "../settings";

import type { TDrawsPart } from "./partPen";

export const drawPixels: TDrawsPart<"pixels"> = (part, { base, dot, place }) => {
	const [x, y] = place(part.at);
	const width = Math.max(...part.rows.map((row) => row.length));
	const left = Math.round(x - width / 2);
	const colors = new Map(
		Object.entries(part.key ?? {}).map(([mark, [text, shade, glows]]) => {
			const { of, tone } = colorOfText(text);

			return [mark, { of, shade: shade + tone, glows: glows ?? part.glows }] as const;
		}),
	);
	part.rows.forEach((row, j) => {
		for (let i = 0; i < row.length; i++) {
			const mark = row[part.isFlipped ? width - 1 - i : i] ?? " ";
			const up = Math.round(y) + part.rows.length - 1 - j;
			const known = colors.get(mark);

			if (known) {
				dot(left + i, up, known.shade, 0, 0, known);
			} else if (mark >= "0" && mark <= "7") {
				dot(left + i, up, Number(mark) + base - 4, 0, 0);
			}
		}
	});
};

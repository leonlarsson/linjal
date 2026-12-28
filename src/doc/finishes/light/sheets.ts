export interface ISheet {
	data: Float32Array;
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

/** Sheets of color to draw on, each knowing the part of it that's drawn on, and kept to be used again. */
export const makeSheets = (width: number, height: number) => {
	const count = width * height;
	const spare: ISheet[] = [];
	const newSheet = (): ISheet =>
		spare.pop() ?? {
			data: new Float32Array(count * 4),
			minX: width,
			minY: height,
			maxX: 0,
			maxY: 0,
		};
	const giveBack = (sheet: ISheet) => {
		for (let y = sheet.minY; y < sheet.maxY; y++) {
			sheet.data.fill(0, (y * width + sheet.minX) * 4, (y * width + sheet.maxX) * 4);
		}

		Object.assign(sheet, { minX: width, minY: height, maxX: 0, maxY: 0 });
		spare.push(sheet);
	};
	const use = (sheet: ISheet, minX: number, minY: number, maxX: number, maxY: number) => {
		sheet.minX = Math.min(sheet.minX, minX);
		sheet.minY = Math.min(sheet.minY, minY);
		sheet.maxX = Math.max(sheet.maxX, maxX);
		sheet.maxY = Math.max(sheet.maxY, maxY);
	};

	/** Blurs a sheet as far as `reach` places, in three goes of a plain average each way. */
	const blur = (sheet: ISheet, reach: number) => {
		const half = Math.round(reach * 0.45);

		if (half < 1 || sheet.maxX <= sheet.minX) {
			return;
		}

		use(
			sheet,
			Math.max(sheet.minX - half * 3, 0),
			Math.max(sheet.minY - half * 3, 0),
			Math.min(sheet.maxX + half * 3, width),
			Math.min(sheet.maxY + half * 3, height),
		);
		const { data, minX, minY, maxX, maxY } = sheet;
		const line = new Float32Array(Math.max(width, height));
		const along = (start: number, step: number, length: number) => {
			for (let go = 0; go < 3; go++) {
				let sum = 0;

				for (let i = 0; i < length; i++) {
					line[i] = data[start + i * step];
				}

				for (let i = 0; i < Math.min(half, length); i++) {
					sum += line[i];
				}

				for (let i = 0; i < length; i++) {
					sum += (i + half < length ? line[i + half] : 0) - (i > half ? line[i - half - 1] : 0);
					data[start + i * step] = sum / (half * 2 + 1);
				}
			}
		};

		for (let channel = 0; channel < 4; channel++) {
			for (let y = minY; y < maxY; y++) {
				along((y * width + minX) * 4 + channel, 4, maxX - minX);
			}

			for (let x = minX; x < maxX; x++) {
				along((minY * width + x) * 4 + channel, width * 4, maxY - minY);
			}
		}
	};

	return { newSheet, giveBack, use, blur };
};

export type TSheets = ReturnType<typeof makeSheets>;

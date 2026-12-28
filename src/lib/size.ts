/** A size in words: "519 kB", "1.5 MB". */
export const sizeInWords = (bytes: number) =>
	bytes >= 1_000_000
		? `${(bytes / 1_000_000).toLocaleString("en", { maximumFractionDigits: 1 })} MB`
		: `${Math.ceil(bytes / 1000).toLocaleString("en")} kB`;

export interface ISize {
	width: number;
	height: number;
}

/** "1920 × 1080". */
export const sizeWords = ({ width, height }: ISize) => `${width} × ${height}`;

/** The size a picture has unless another is asked for. */
export const FULL_HD: ISize = { width: 1920, height: 1080 };

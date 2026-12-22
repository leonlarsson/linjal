/** A size in words: "519 kB", "1.5 MB". */
export const sizeInWords = (bytes: number) =>
	bytes >= 1_000_000
		? `${(bytes / 1_000_000).toLocaleString("en", { maximumFractionDigits: 1 })} MB`
		: `${Math.ceil(bytes / 1000).toLocaleString("en")} kB`;

/** A size that's a guess, no more exact than it is: "300 kB", "7 MB", "24 MB". */
export const roughSizeInWords = (bytes: number) => {
	const digit = 10 ** Math.floor(Math.log10(Math.max(bytes, 1000)));
	const step = bytes >= 10_000_000 ? digit / 10 : digit;
	return sizeInWords(Math.max(Math.round(bytes / step) * step, 1000));
};

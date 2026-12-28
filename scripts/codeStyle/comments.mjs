import ts from "typescript";

const MOST_LINES = 3;
const MOST_CHARACTERS = 110;
/** Lint notes, licences and tags are written as whoever reads them asks. */
const IS_FREE = /biome-ignore|\bMIT\b|licen[cs]e|copyright|^@/im;

const commentsOfCss = (text) =>
	[...text.matchAll(/\/\*[\s\S]*?\*\//g)].map((match) => [
		match.index,
		match.index + match[0].length,
	]);

const commentsOfScript = (source) => {
	const { text } = source;
	const found = new Map();

	const visit = (node) => {
		for (const range of [
			...(ts.getLeadingCommentRanges(text, node.pos) ?? []),
			...(ts.getTrailingCommentRanges(text, node.end) ?? []),
		]) {
			found.set(range.pos, range);
		}

		ts.forEachChild(node, visit);
	};

	visit(source);

	const blocks = [];

	for (const { pos, end, kind } of [...found.values()].sort((a, b) => a.pos - b.pos)) {
		const last = blocks.at(-1);
		const isLine = kind === ts.SyntaxKind.SingleLineCommentTrivia;
		const goesOn = isLine && last?.isLine && /^\r?\n[ \t]*$/.test(text.slice(last.end, pos));

		if (goesOn) {
			last.end = end;
		} else {
			blocks.push({ pos, end, isLine });
		}
	}

	return blocks.map(({ pos, end }) => [pos, end]);
};

const linesOf = (comment) =>
	comment
		.replace(/^\/\*\*?|\*\/$/g, "")
		.split("\n")
		.map((line) =>
			line
				.trim()
				.replace(/^(\/\/|\*)\s?/, "")
				.trim(),
		)
		.filter(Boolean);

const faultOf = (comment) => {
	const lines = linesOf(comment);

	if (IS_FREE.test(lines.join("\n"))) {
		return null;
	}

	if (lines.length > MOST_LINES) {
		return `a comment has ${MOST_LINES} lines at most`;
	}

	if (lines.slice(0, -1).some((line) => !/[.?!:`]$/.test(line))) {
		return "a comment's sentence is cut in half: a line is a sentence";
	}

	return lines.some((line) => line.length > MOST_CHARACTERS)
		? `a comment's sentence has ${MOST_CHARACTERS} characters at most`
		: null;
};

/** The comments of a file that are too long, or whose sentences wrap. */
export const commentFaultsIn = (source, isCss) =>
	(isCss ? commentsOfCss(source.text) : commentsOfScript(source)).flatMap(([pos, end]) => {
		const fault = faultOf(source.text.slice(pos, end));

		return fault ? [{ line: source.getLineAndCharacterOfPosition(pos).line + 1, fault }] : [];
	});

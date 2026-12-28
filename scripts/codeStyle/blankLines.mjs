import ts from "typescript";

const JSX_BLOCKS = new Set([
	ts.SyntaxKind.JsxElement,
	ts.SyntaxKind.JsxSelfClosingElement,
	ts.SyntaxKind.JsxFragment,
	ts.SyntaxKind.JsxExpression,
]);

const isWrappedSpace = (node) =>
	ts.isJsxExpression(node) &&
	node.expression !== undefined &&
	ts.isStringLiteral(node.expression) &&
	node.expression.text.trim() === "";

const isJsxComment = (node) => ts.isJsxExpression(node) && !node.expression;

/** Where a blank line is missing between two children: right after the first. */
const gapsInJsx = (node, lineOf, source) => {
	const children = node.children.filter(
		(child) => !(ts.isJsxText(child) && child.containsOnlyTriviaWhiteSpaces),
	);

	return children.slice(0, -1).flatMap((child, index) => {
		const next = children[index + 1];
		const areBlocks = JSX_BLOCKS.has(child.kind) && JSX_BLOCKS.has(next.kind);
		const isExempt = isJsxComment(child) || isWrappedSpace(child) || isWrappedSpace(next);
		const isTight = lineOf(next.getStart(source)) - lineOf(child.getEnd()) === 1;

		return areBlocks && !isExempt && isTight ? [child.getEnd()] : [];
	});
};

const APART = new Set([
	ts.SyntaxKind.IfStatement,
	ts.SyntaxKind.ForStatement,
	ts.SyntaxKind.ForOfStatement,
	ts.SyntaxKind.ForInStatement,
	ts.SyntaxKind.WhileStatement,
	ts.SyntaxKind.DoStatement,
	ts.SyntaxKind.SwitchStatement,
	ts.SyntaxKind.TryStatement,
	ts.SyntaxKind.ReturnStatement,
]);

const gapsInStatements = (node, lineOf, source) =>
	node.statements.slice(0, -1).flatMap((statement, index) => {
		const next = node.statements[index + 1];

		if (!APART.has(statement.kind) && !APART.has(next.kind)) {
			return [];
		}

		const trailing = ts.getTrailingCommentRanges(source.text, statement.getEnd())?.at(-1);
		const end = trailing?.end ?? statement.getEnd();
		const leading = ts.getLeadingCommentRanges(source.text, end)?.at(0);
		const start = leading?.pos ?? next.getStart(source);

		return lineOf(start) - lineOf(end) === 1 ? [end] : [];
	});

/** Where a file needs a blank line: between sibling JSX children, and round if, loops, switch, try and return. */
export const gapsIn = (source) => {
	const gaps = [];
	const lineOf = (position) => source.getLineAndCharacterOfPosition(position).line;

	const visit = (node) => {
		if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
			gaps.push(...gapsInJsx(node, lineOf, source));
		}

		if (ts.isBlock(node) || ts.isSourceFile(node) || ts.isCaseOrDefaultClause(node)) {
			gaps.push(...gapsInStatements(node, lineOf, source));
		}

		ts.forEachChild(node, visit);
	};

	visit(source);

	return gaps.sort((a, b) => a - b).map((position) => ({ position, line: lineOf(position) + 1 }));
};

export const withGaps = (text, gaps) =>
	gaps.reduceRight(
		(all, { position }) => `${all.slice(0, position)}\n${all.slice(position)}`,
		text,
	);

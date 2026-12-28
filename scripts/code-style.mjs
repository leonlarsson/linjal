#!/usr/bin/env node
// The house rules Biome has no rule for, as part of `pnpm check` and `pnpm check:fix`:
// - a blank line between sibling JSX children,
// - a blank line above and below if, loops, switch, try and return.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FOLDERS = ["src", "e2e", "scripts", "docs"];
const MADE_BY_TOOLS = /routeTree\.gen\.ts$/;
const fixes = process.argv.includes("--fix");

const filesIn = (folder) =>
	readdirSync(join(ROOT, folder), { recursive: true })
		.filter((name) => /\.(tsx?|mjs)$/.test(name) && !MADE_BY_TOOLS.test(name))
		.map((name) => join(ROOT, folder, name));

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

/** Where a blank line is missing between two statements: at the end of the first one's line. */
const gapsInStatements = (node, lineOf, source) =>
	node.statements.slice(0, -1).flatMap((statement, index) => {
		const next = node.statements[index + 1];

		if (!APART.has(statement.kind) && !APART.has(next.kind)) {
			return [];
		}

		// A comment at the end of the first one's line is its own, and one above the next is the next's.
		const trailing = ts.getTrailingCommentRanges(source.text, statement.getEnd())?.at(-1);
		const end = trailing?.end ?? statement.getEnd();
		const leading = ts.getLeadingCommentRanges(source.text, end)?.at(0);
		const start = leading?.pos ?? next.getStart(source);

		return lineOf(start) - lineOf(end) === 1 ? [end] : [];
	});

const gapsIn = (source) => {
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

const withGaps = (text, gaps) =>
	gaps.reduceRight(
		(all, { position }) => `${all.slice(0, position)}\n${all.slice(position)}`,
		text,
	);

let count = 0;

for (const path of FOLDERS.flatMap(filesIn)) {
	const text = readFileSync(path, "utf8");
	const gaps = gapsIn(ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true));
	count += gaps.length;

	if (fixes && gaps.length > 0) {
		writeFileSync(path, withGaps(text, gaps));
	} else {
		for (const { line } of gaps) {
			console.error(`${relative(ROOT, path)}:${line}  needs a blank line after this`);
		}
	}
}

if (count > 0) {
	console.log(
		fixes ? `Added ${count} blank lines.` : `${count} blank lines missing: pnpm check:fix`,
	);
	process.exitCode = fixes ? 0 : 1;
}

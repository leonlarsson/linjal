#!/usr/bin/env node
// The house rules Biome has no rule for, part of `pnpm check` and `pnpm check:fix`.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

import { gapsIn, withGaps } from "./codeStyle/blankLines.mjs";
import { commentFaultsIn } from "./codeStyle/comments.mjs";
import { missingPathsIn } from "./codeStyle/docPaths.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FOLDERS = ["src", "e2e", "scripts", "docs"];
const MADE_BY_TOOLS = /routeTree\.gen\.ts$/;
const fixes = process.argv.includes("--fix");

const filesIn = (folder) =>
	readdirSync(join(ROOT, folder), { recursive: true })
		.filter((name) => /\.(tsx?|mjs|css)$/.test(name) && !MADE_BY_TOOLS.test(name))
		.map((name) => join(ROOT, folder, name));

let missing = 0;
let faults = 0;

for (const path of FOLDERS.flatMap(filesIn)) {
	const text = readFileSync(path, "utf8");
	const isCss = path.endsWith(".css");
	const source = ts.createSourceFile(
		isCss ? "styles.ts" : path,
		text,
		ts.ScriptTarget.Latest,
		true,
	);
	const gaps = isCss ? [] : gapsIn(source);
	missing += gaps.length;

	for (const { line, fault } of commentFaultsIn(source, isCss)) {
		faults++;
		console.error(`${relative(ROOT, path)}:${line}  ${fault}`);
	}

	if (fixes && gaps.length > 0) {
		writeFileSync(path, withGaps(text, gaps));
	} else {
		for (const { line } of gaps) {
			console.error(`${relative(ROOT, path)}:${line}  needs a blank line after this`);
		}
	}
}

const lost = missingPathsIn(ROOT);

for (const { path, line, fault } of lost) {
	console.error(`${path}:${line}  ${fault}`);
}

if (missing > 0) {
	console.log(
		fixes ? `Added ${missing} blank lines.` : `${missing} blank lines missing: pnpm check:fix`,
	);
}

if (faults > 0) {
	console.log(`${faults} comments to shorten by hand.`);
}

process.exitCode = faults > 0 || lost.length > 0 || (missing > 0 && !fixes) ? 1 : 0;

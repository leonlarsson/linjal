import { mainColorOf } from "#/doc/look/paint";
import { makeGroup, newDoc } from "#/doc/makers";
import { pdfToSvg } from "#/doc/pdf/readPdf";
import { type TGroup } from "#/doc/schema";
import { type TShape } from "#/doc/schema/shape";
import { svgInText } from "#/doc/svg/svgText";

import { openReadyMotions } from "../animating/readyMotions";
import { notify } from "../asking/toasts";
import { isOwnCopy, noteOutsidePaste } from "../commands/ownCopy";
import type { IFileHandle } from "../keeping/fileHandles";
import { FILE_ENDING, goHome, openDocFile, startDoc } from "../keeping/persistence";
import { editor, NO_SELECTION } from "../store/store";
import { toolOf } from "../tools";

import { shapesFromSvg } from "./importSvg";

/**
 * Bringing files in: an SVG becomes shapes that can be edited and animated (and so does a PDF's
 * first page, or an .ai file's, which holds its artwork as a PDF), and a document file is
 * opened. Images (PNG, JPEG and the like) aren't taken: a document holds drawings only.
 */

/**
 * Adds shapes on top; with a name, and more than one of them, as a group of that name. The
 * groups the shapes came with (`inner`) go inside it.
 */
const addShapes = (shapes: TShape[], groupName?: string, inner: TGroup[] = []) => {
	const state = editor();
	toolOf(state.tool).onCancel?.();
	const group = groupName && shapes.length > 1 ? makeGroup(groupName) : null;
	state.commit((doc) => {
		if (group) {
			doc.groups.push(group);
		}

		doc.groups.push(
			...inner.map((own) => ({ ...own, parentId: own.parentId ?? group?.id ?? null })),
		);
		doc.shapes.push(
			...shapes.map((shape) => ({ ...shape, groupId: shape.groupId ?? group?.id ?? null })),
		);
	});
	state.setTool("select");
	state.select({ ...NO_SELECTION, shapeIds: shapes.map((shape) => shape.id) });
};

const nameOfFile = (file: File) => file.name.replace(/\.[^.]+$/, "") || "Imported";

/**
 * Brings SVG code in as shapes. `from` is what to call where it came from: a file's name, or
 * "the pasted SVG". Returns whether anything was added.
 */
export const importSvgText = (
	text: string,
	from: string,
	groupName: string,
	/** What was left out before the SVG was made (a PDF's text and pictures). */
	skippedBefore = 0,
) => {
	const state = editor();
	const svg = svgInText(text);
	const imported =
		svg === null
			? null
			: shapesFromSvg(svg, {
					width: state.doc.width,
					height: state.doc.height,
					currentColor: mainColorOf(state.brush.stroke.paint),
				});

	if (!imported) {
		notify(`Couldn't read ${from}`, "Nothing was changed.", "error");

		return false;
	}

	const skipped = imported.skippedCount + skippedBefore;
	const left =
		skipped === 1
			? " Skipped 1 unsupported element (text or image)."
			: skipped > 1
				? ` Skipped ${skipped} unsupported elements (text or images).`
				: "";

	if (imported.shapes.length === 0) {
		notify(`Nothing to import from ${from}`, `It has no paths or shapes.${left}`, "error");

		return false;
	}

	addShapes(imported.shapes, groupName, imported.groups);
	const count = imported.shapes.length;
	notify(
		`Imported ${count} shape${count === 1 ? "" : "s"} from ${from}`,
		`${count > 1 ? "Added as one group." : ""}${left}`.trim() || undefined,
		"success",
		{ label: "Add motion…", onClick: openReadyMotions },
	);

	return true;
};

const importSvg = async (file: File) =>
	importSvgText(await file.text(), file.name, nameOfFile(file));

const importPdf = async (file: File) => {
	const artwork = await pdfToSvg(new Uint8Array(await file.arrayBuffer()));

	if (!artwork) {
		notify(
			`Couldn't read ${file.name}`,
			file.name.toLowerCase().endsWith(".ai")
				? "Only .ai files saved with PDF content can be read."
				: "Nothing was changed.",
			"error",
		);

		return;
	}

	importSvgText(artwork.svg, file.name, nameOfFile(file), artwork.skippedCount);
};

const isSvgFile = (file: File) =>
	file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");

const isPdfFile = (file: File) => file.type === "application/pdf" || /\.(pdf|ai)$/i.test(file.name);

/**
 * Takes what a paste brought from outside: copied files (SVGs, PDFs) or SVG
 * code as text, alone or inside HTML. Returns whether there was anything of that kind, so the
 * caller knows not to paste the editor's own copied shapes as well.
 */
export const importFromPaste = (data: DataTransfer | null) => {
	if (!data) {
		return false;
	}

	const files = [...data.files];

	if (files.length > 0) {
		void importFiles(files);

		return true;
	}

	const text = data.getData("text/plain");

	if (text !== "" && isOwnCopy(text)) {
		// What Copy here put on the clipboard: pasted as the shapes themselves, keyframes and all.
		return false;
	}

	for (const candidate of [text, data.getData("text/html")]) {
		if (svgInText(candidate) !== null) {
			noteOutsidePaste(text);
			importSvgText(candidate, "the pasted SVG", "Pasted SVG");

			return true;
		}
	}

	return false;
};

/** Brings files in, each by what it is. */
export const importFiles = async (files: File[], handles: (IFileHandle | null)[] = []) => {
	for (const [at, file] of files.entries()) {
		const name = file.name.toLowerCase();

		if (isSvgFile(file)) {
			await importSvg(file);
		} else if (isPdfFile(file)) {
			await importPdf(file);
		} else if (name.endsWith(FILE_ENDING) || name.endsWith(".json")) {
			await openDocFile(file, handles[at] ?? null);
		} else {
			notify(
				`Can't import ${file.name}`,
				name.endsWith(".eps")
					? "EPS can't be read. Save it as SVG or PDF instead."
					: file.type.startsWith("image/")
						? "Images can't be imported: only drawings (SVG, PDF, AI)."
						: "Supported files: SVG, PDF, AI.",
				"error",
			);
		}
	}
};

/** Gives artwork a blank artboard of its own. With nothing to put on it, the start page is back. */
const startWithArtwork = async (bringIn: () => unknown) => {
	const { isHome } = editor();
	const startedId = await startDoc(newDoc({ name: "Untitled" }), { isFresh: true });
	await bringIn();
	const { doc } = editor();

	if (isHome && doc.id === startedId && doc.shapes.length === 0) {
		await goHome();
	}
};

/**
 * Brings files in where there's no document to bring them into, or the open one is to stay as it
 * is: artwork gets a blank artboard of its own first.
 */
export const startFromFiles = async (files: File[], handles: (IFileHandle | null)[] = []) => {
	const bringIn = () => importFiles(files, handles);
	const holdsArtwork = files.some((file) => isSvgFile(file) || isPdfFile(file));
	await (holdsArtwork ? startWithArtwork(bringIn) : bringIn());
};

/** Brings in SVG code from the box for it: into the open document, or on the start page into a new one. */
export const importSvgCode = async (code: string) => {
	const bringIn = () => importSvgText(code, "the pasted SVG", "Pasted SVG");
	await (editor().isHome ? startWithArtwork(bringIn) : bringIn());
};

/** Asks for SVGs and PDFs and brings them in; nothing happens when it's closed without choosing. */
export const pickFilesToImport = (bringIn: (files: File[]) => Promise<void> = importFiles) => {
	const input = document.createElement("input");
	input.type = "file";
	input.multiple = true;
	input.accept = ".svg,image/svg+xml,.pdf,application/pdf,.ai";
	input.addEventListener("change", () => {
		void bringIn([...(input.files ?? [])]);
	});
	input.click();
};

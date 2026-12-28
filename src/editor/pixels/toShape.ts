import { pictureOf } from "#/doc/pixels/draw";
import { boxOfPicture } from "#/doc/pixels/resize";
import { MOST_SIDES, outlinesOfPicture } from "#/doc/pixels/toShape";

import { notify } from "../asking/toasts";
import { convertTextToShapes } from "../commands/text";
import { editor } from "../store/store";

import { frameInHand, isPicture, leavePixels } from "./pictures";

const picturesSelected = () => {
	const { doc, selection } = editor();

	return doc.shapes
		.filter(isPicture)
		.filter(({ id, isLocked }) => !isLocked && selection.shapeIds.includes(id));
};

/** Makes the selected pixel pictures drawings of points and lines, each patch of a color a surface to fill. */
const convertPixelsToShapes = () => {
	const pictures = picturesSelected();
	const made = new Map(
		pictures.flatMap((shape) => {
			const picture = pictureOf(shape.pixels, frameInHand(shape.pixels));
			const outlines = outlinesOfPicture(picture, boxOfPicture(shape));

			return outlines ? [[shape.id, outlines] as const] : [];
		}),
	);

	if (made.size === 0) {
		notify(
			"Nothing was converted",
			`The picture is empty, or has too many small patches (over ${MOST_SIDES.toLocaleString("en")} sides). Fewer colors or no dots make fewer.`,
		);

		return;
	}

	const hadFrames = pictures.some(({ pixels }) => pixels.frames.length > 1);
	editor().commit((doc) => {
		for (const shape of doc.shapes) {
			const outlines = made.get(shape.id);

			if (outlines) {
				Object.assign(shape, outlines, { fill: null });
				delete shape.pixels;
			}
		}

		doc.animation.tracks = doc.animation.tracks.filter(
			({ shapeId, property }) => !made.has(shapeId) || !property.startsWith("pixels"),
		);
	});

	if (editor().isInPixels) {
		leavePixels();
	}

	notify(
		"Converted to shapes",
		`Each patch of color is a surface that can be filled by itself.${hadFrames ? " It's the frame that showed; undo brings the others back." : ""}`,
	);
};

/** Text's letters and pixel pictures as plain shapes, whichever are selected. */
export const convertToShapes = async () => {
	if (picturesSelected().length > 0) {
		convertPixelsToShapes();
	}

	await convertTextToShapes();
};

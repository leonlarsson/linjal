import { newDoc } from "#/doc/makers";
import { type TDoc } from "#/doc/schema";

import { pixelShape } from "./picture/shape";
import { camp } from "./scenes/camp";
import { castle } from "./scenes/castle";
import { dungeon } from "./scenes/dungeon";
import { room } from "./scenes/room";
import { type IPixelScene, PIXEL_SIZE, WIDTH } from "./scenes/sceneParts";
import { village } from "./scenes/village";
import { winterNight } from "./scenes/winterNight";

export const PIXEL_SCENES: readonly IPixelScene[] = [
	{
		id: "castle",
		name: "Fairy-tale castle",
		tags: "alps mountains forest meadow sunset golden hour landscape",
		make: castle,
	},
	{
		id: "winter-night",
		name: "Winter night",
		tags: "village church snow medieval isometric above gothic",
		make: winterNight,
	},
	{ id: "village", name: "Village", tags: "houses day windmill church", make: village },
	{ id: "camp", name: "Camp at night", tags: "tent fire dark stars forest", make: camp },
	{ id: "room", name: "Evening room", tags: "home inside sofa fireplace lamp", make: room },
	{ id: "dungeon", name: "Dungeon", tags: "game castle knight torch portal", make: dungeon },
];

/** A scene as a document of its own. */
export const docOfScene = ({ name, make }: IPixelScene): TDoc => {
	const pixels = make();
	// A large one has smaller pixels, so it's as large on the page.
	const pixelSize = pixels.width > WIDTH ? PIXEL_SIZE / 2 : PIXEL_SIZE;
	const [maxX, maxY] = [pixels.width * pixelSize, pixels.height * pixelSize];
	const doc = newDoc({ name, width: maxX, height: maxY });
	const seconds = pixels.frames.reduce((sum, frame) => sum + frame.seconds, 0);

	return {
		...doc,
		animation: { ...doc.animation, ...(pixels.frames.length > 1 && { duration: seconds }) },
		shapes: [pixelShape(pixels, { minX: 0, minY: 0, maxX, maxY }, name)],
	};
};

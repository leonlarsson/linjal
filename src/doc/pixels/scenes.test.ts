import { expect, it } from "vitest";

import { checkDoc } from "../check";

import { loadBlocks } from "./blockLoader";
import { docOfScene, PIXEL_SCENES } from "./scenes";

it("every scene opens, with nothing in it dropped or missing", async () => {
	await loadBlocks();
	for (const scene of PIXEL_SCENES) {
		const { errors, warnings } = checkDoc(JSON.parse(JSON.stringify(docOfScene(scene))));
		expect({ id: scene.id, errors, warnings }).toEqual({
			id: scene.id,
			errors: [],
			warnings: [],
		});
	}
});

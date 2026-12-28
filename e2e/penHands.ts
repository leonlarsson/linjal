import { act, onCanvas, openEditor, read } from "./editor";

export const click = async (page: Parameters<typeof openEditor>[0], point: [number, number]) => {
	const at = await onCanvas(page, point);
	await page.mouse.click(at.x, at.y);
};

/** An empty document, so a test draws on a clean artboard. */
export const startBlank = (page: Parameters<typeof openEditor>[0]) =>
	act(page, (s) =>
		s.openDoc({ ...s.doc, shapes: [], animation: { ...s.doc.animation, tracks: [] } }),
	);

export const penPress = async (
	page: Parameters<typeof onCanvas>[0],
	at: [number, number],
	by: [number, number] | null = null,
	modifier: "Alt" | null = null,
) => {
	const spot = await onCanvas(page, at);
	await page.mouse.move(spot.x, spot.y);

	if (modifier) {
		await page.keyboard.down(modifier);
	}

	await page.mouse.down();

	if (by) {
		await page.mouse.move(spot.x + by[0], spot.y + by[1], { steps: 5 });
	}

	await page.mouse.up();

	if (modifier) {
		await page.keyboard.up(modifier);
	}

	await page.waitForTimeout(650);
};

export const handlesAtFirstPoint = (page: Parameters<typeof onCanvas>[0]) =>
	read(page, (s) => {
		const shape = s.doc.shapes[0];
		const id = shape.points[0].id;

		return shape.edges.flatMap((edge) =>
			edge.a === id ? [edge.handleA] : edge.b === id ? [edge.handleB] : [],
		);
	});

export const startBlob = async (page: Parameters<typeof onCanvas>[0]) => {
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.shapes = [];
			doc.groups = [];
		}),
	);
	await page.keyboard.press("p");
	await penPress(page, [300, 100], [70, 0]);
	await penPress(page, [420, 300], [0, 50]);
	await penPress(page, [300, 420], [-50, 0]);
	await penPress(page, [120, 300], [0, -60]);
};

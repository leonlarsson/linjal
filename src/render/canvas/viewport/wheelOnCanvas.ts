import { zoomAt } from "#/editor/canvas/view";
import { useEditor } from "#/editor/store/store";
import type { TVec } from "#/lib/math";

/** A wheel zooms around the pointer. A trackpad moves the view, and zooms by pinching. */
export const wheelOnCanvas = (event: WheelEvent) => {
	event.preventDefault();
	const box = (event.currentTarget as Element).getBoundingClientRect();
	const at: TVec = [event.clientX - box.left, event.clientY - box.top];
	const isMouseWheel =
		event.deltaX === 0 && Number.isInteger(event.deltaY) && Math.abs(event.deltaY) >= 50;

	if (event.ctrlKey || event.metaKey) {
		zoomAt(at, Math.exp(-event.deltaY * (isMouseWheel ? 0.0025 : 0.012)));
	} else if (isMouseWheel && !event.shiftKey) {
		zoomAt(at, Math.exp(-event.deltaY * 0.0018));
	} else {
		const { view, setView } = useEditor.getState();
		const dx = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
		const dy = event.shiftKey && event.deltaX === 0 ? 0 : event.deltaY;
		setView({ zoom: view.zoom, x: view.x - dx, y: view.y - dy });
	}
};

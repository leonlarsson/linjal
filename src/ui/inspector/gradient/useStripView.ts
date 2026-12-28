import { useEffect, useRef, useState } from "react";

import { clamp } from "#/lib/math";

export const MAX_ZOOM = 200;

/** Which part of the gradient the strip shows, zoomed by the wheel around the pointer. */
export const useStripView = () => {
	const area = useRef<HTMLDivElement>(null);
	const track = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	const [zoom, setZoom] = useState(1);
	const [viewStart, setViewStart] = useState(0);
	const span = 1 / zoom;
	const start = clamp(viewStart, 0, 1 - span);

	useEffect(() => {
		const element = track.current;

		if (!element) {
			return;
		}

		const observer = new ResizeObserver(() => setWidth(element.clientWidth));
		observer.observe(element);

		return () => observer.disconnect();
	}, []);

	const shareOf = (offset: number) => (offset - start) / span;
	const offsetAt = (clientX: number) => {
		const rect = track.current?.getBoundingClientRect();

		return rect && rect.width > 0 ? start + ((clientX - rect.left) / rect.width) * span : 0;
	};
	const showAt = (offset: number, nextZoom: number) => {
		const nextSpan = 1 / nextZoom;
		setZoom(nextZoom);
		setViewStart(clamp(offset - nextSpan / 2, 0, 1 - nextSpan));
	};

	const panTo = (offset: number) => setViewStart(clamp(offset - span / 2, 0, 1 - span));
	/** Brings a place on it into view, if it isn't. */
	const reveal = (offset: number) => {
		const margin = span * 0.03;

		if (offset < start + margin || offset > start + span - margin) {
			panTo(offset);
		}
	};

	const view = useRef({ zoom, start });
	view.current = { zoom, start };
	useEffect(() => {
		const element = area.current;

		if (!element) {
			return;
		}

		const onWheel = (event: WheelEvent) => {
			event.preventDefault();
			const rect = (track.current ?? element).getBoundingClientRect();
			const { zoom: was, start: from } = view.current;
			const sideways = event.shiftKey ? event.deltaY : event.deltaX;

			if (Math.abs(sideways) > Math.abs(event.deltaY) || event.shiftKey) {
				setViewStart(clamp(from + sideways / rect.width / was, 0, 1 - 1 / was));

				return;
			}

			const share = clamp((event.clientX - rect.left) / rect.width, 0, 1);
			const at = from + share / was;
			const next = clamp(was * Math.exp(-event.deltaY * 0.0025), 1, MAX_ZOOM);
			setZoom(next);
			setViewStart(clamp(at - share / next, 0, 1 - 1 / next));
		};
		element.addEventListener("wheel", onWheel, { passive: false });

		return () => element.removeEventListener("wheel", onWheel);
	}, []);

	return { area, track, width, zoom, start, span, shareOf, offsetAt, showAt, panTo, reveal };
};

export type TStripView = ReturnType<typeof useStripView>;

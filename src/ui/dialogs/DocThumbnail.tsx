import { useEffect, useRef } from "react";

import { keepOnHotReload } from "#/lib/hot";
import { type IDocStillAsk, stillOf } from "#/render/playing/docStill";
import { type IPictureMaker, startPictureMaker } from "#/render/workers/pictureMaker";

import { useIsNear } from "../shell/useIsNear";

import styles from "./DocThumbnail.module.css";

/** The pictures made this visit, the latest last, by what they show and how large they are. */
const made = keepOnHotReload("docThumbnails", () => new Map<string, HTMLCanvasElement>());
/** How many are held on to: a few screens of them. */
const MOST_KEPT = 120;

/** One for all of them, started with the first and there for the visit. */
let maker: IPictureMaker<IDocStillAsk> | null = null;
const makerOfAll = () => {
	maker ??= startPictureMaker<IDocStillAsk>("still", (ask) => ({ kind: "still", ask }), stillOf);

	return maker;
};

const keep = (key: string, picture: CanvasImageSource, width: number, height: number) => {
	const copy = document.createElement("canvas");
	copy.width = width;
	copy.height = height;
	copy.getContext("2d")?.drawImage(picture, 0, 0);
	made.set(key, copy);
	const [oldest] = made.keys();

	if (made.size > MOST_KEPT) {
		made.delete(oldest);
	}
};

interface IDocThumbnailProps {
	docId: string;
	/** When it was last changed: the picture is made again only after that. */
	changedAt: number;
}

/**
 * A small picture of a kept document that fills its place: its whole artboard. It's read and made away from
 * the page, once it's in view or nearly, so a long list of heavy ones costs what's seen of it.
 */
export const DocThumbnail = ({ docId, changedAt }: IDocThumbnailProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const isNear = useIsNear(canvas);
	useEffect(() => {
		const element = canvas.current;

		if (!element || !isNear) {
			return;
		}

		const ratio = Math.min(window.devicePixelRatio || 1, 2);
		const width = Math.round(element.clientWidth * ratio);
		const height = Math.round(element.clientHeight * ratio);

		if (width === 0 || height === 0) {
			return;
		}

		const key = `${docId}:${changedAt}@${width}x${height}`;
		const show = (picture: CanvasImageSource) => {
			element.width = width;
			element.height = height;
			element.getContext("2d")?.drawImage(picture, 0, 0);
		};
		const known = made.get(key);

		if (known) {
			show(known);

			return;
		}

		return makerOfAll().ask({ docId, width, height }, (picture) => {
			keep(key, picture, width, height);
			show(picture);
		});
	}, [docId, changedAt, isNear]);

	return <canvas ref={canvas} className={styles.thumbnail} />;
};

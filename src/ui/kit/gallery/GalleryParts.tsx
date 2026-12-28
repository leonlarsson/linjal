import { type ReactNode } from "react";

import { notify } from "#/editor/asking/toasts";

import styles from "../KitGallery.module.css";

export const SWATCHES = [
	"#2ff0b4",
	"#74f8d0",
	"#ff4d3d",
	"#ffb224",
	"#7c5cff",
	"#3aa0ff",
	"#ff5fd2",
	"#dbe6e3",
	"#7d8b88",
	"#050608",
	"#2ff0b480",
	"#ff4d3d40",
];

export const Block = ({ title, children }: { title: string; children: ReactNode }) => {
	return (
		<section className={styles.block}>
			<h2 className={styles.blockTitle}>{title}</h2>

			{children}
		</section>
	);
};

export const Row = ({ caption, children }: { caption: string; children: ReactNode }) => {
	return (
		<div className={styles.row}>
			<span className={styles.caption}>{caption}</span>

			<div className={styles.rowParts}>{children}</div>
		</div>
	);
};

export const said = (what: string) => notify(what);

export type TAlign = "left" | "center" | "right";

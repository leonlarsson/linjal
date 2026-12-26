import styles from "./Pixels.module.css";

/** A small picture made of pixels, larger and still sharp. */
export const Sample = ({ url }: { url: string }) => (
	<img className={styles.sample} src={url} alt="" draggable={false} />
);

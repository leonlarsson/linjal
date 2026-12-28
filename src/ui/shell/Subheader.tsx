import styles from "../inspector/Inspector.module.css";

/** A heading between a panel's sections: what follows belongs to something else than what's above it. */
export const Subheader = ({ kind, title }: { kind: string; title: string }) => (
	<header className={styles.subheader}>
		<span className={styles.kind}>{kind}</span>

		<span className={styles.title}>{title}</span>
	</header>
);

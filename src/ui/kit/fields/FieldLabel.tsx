import { useFieldName } from "../PanelFilter";

import styles from "./Fields.module.css";

interface IFieldLabelProps {
	label: string;
	htmlFor?: string;
	id?: string;
}

/** A field's label; where its owner's name is left out of it, screen readers still hear it whole. */
export const FieldLabel = ({ label, htmlFor, id }: IFieldLabelProps) => {
	const name = useFieldName(label);

	return (
		<label className={styles.label} htmlFor={htmlFor} id={id}>
			{name === label ? (
				label
			) : (
				<>
					<span className={styles.unseen}>{name}</span>

					<span aria-hidden="true">{label}</span>
				</>
			)}
		</label>
	);
};

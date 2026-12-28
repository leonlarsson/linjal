import { deleteKeptDoc, duplicateKeptDoc, type IKeptDoc } from "#/editor/keeping/persistence";

import { Icon, Menu, MenuItem, MenuPopup, MenuTrigger } from "../kit";

interface IKeptDocMenuProps {
	kept: IKeptDoc;
	/** Called after the documents changed, to read them again. */
	onChange: () => void;
}

/** What's done with a kept document without opening it. */
export const KeptDocMenu = ({ kept, onChange }: IKeptDocMenuProps) => (
	<Menu>
		<MenuTrigger iconOnly label={`More for ${kept.name}`} tooltip="More">
			<Icon name="more" />
		</MenuTrigger>

		<MenuPopup>
			<MenuItem label="Duplicate" onClick={() => void duplicateKeptDoc(kept).then(onChange)} />

			<MenuItem label="Delete…" onClick={() => deleteKeptDoc(kept, onChange)} />
		</MenuPopup>
	</Menu>
);

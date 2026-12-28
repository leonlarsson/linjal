import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { useId, useState } from "react";

import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { SearchField, Switch } from "./fields";
import { NUMBER_FORMAT, NUMBER_LOCALE, NumberBox } from "./fields/NumberBox";
import { SelectBox } from "./fields/SelectField";
import { Unseen } from "./Unseen";

import styles from "./SettingsDialog.module.css";

interface ISettingsRowBase {
	label: string;
	/** One or two plain sentences under the label: what it does, and what off means. */
	description?: string;
	/** More words that find it. */
	keywords?: string;
}

interface ISettingsSwitch extends ISettingsRowBase {
	kind: "switch";
	checked: boolean;
	onChange: (checked: boolean) => void;
}

interface ISettingsNumber extends ISettingsRowBase {
	kind: "number";
	value: number;
	min?: number;
	max?: number;
	suffix?: string;
	onChange: (value: number) => void;
}

interface ISettingsSelect extends ISettingsRowBase {
	kind: "select";
	value: string;
	options: { value: string; label: string }[];
	onChange: (value: string) => void;
}

/** One setting: its name and what it does on the left, its control on the right. */
export type TSettingsRow = ISettingsSwitch | ISettingsNumber | ISettingsSelect;

export interface ISettingsGroup {
	title: string;
	rows: TSettingsRow[];
}

export interface ISettingsPage {
	id: string;
	label: string;
	groups: ISettingsGroup[];
	/** Puts this page's settings back to their defaults; `isChanged` says whether any differs now. */
	reset?: { onReset: () => void; isChanged: boolean };
}

interface ISettingsDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	/** What the search box is called, e.g. "Search preferences". */
	searchLabel: string;
	pages: ISettingsPage[];
	/** A line under the page list, e.g. where these settings are kept. */
	note?: string;
	/** Puts every setting back to its default. */
	resetAll?: { label: string; onReset: () => void; isChanged: boolean };
	/** Under everything in the side column: what deletes more than settings. */
	danger?: { label: string; onClick: () => void };
}

const matches = (row: TSettingsRow, words: string[]) => {
	const text = `${row.label} ${row.description ?? ""} ${row.keywords ?? ""}`.toLowerCase();

	return words.every((word) => text.includes(word));
};

/**
 * A setting's row. Unlike a panel's field, it has the room to say its whole name and what it
 * does in the open, so nothing is cut short or kept in a tooltip.
 */
const SettingsRow = ({ row }: { row: TSettingsRow }) => {
	const id = useId();
	const text = (
		<div className={styles.rowText}>
			<label htmlFor={id} className={styles.rowLabel}>
				{row.label}
			</label>

			{row.description && <p className={styles.rowDescription}>{row.description}</p>}
		</div>
	);

	if (row.kind === "switch") {
		return (
			<div className={styles.row}>
				{text}

				<div className={styles.rowSwitch}>
					<Switch id={id} label={row.label} checked={row.checked} onChange={row.onChange} />
				</div>
			</div>
		);
	}

	if (row.kind === "select") {
		return (
			<div className={styles.row}>
				{text}

				<div className={styles.rowSelect}>
					<SelectBox id={id} value={row.value} options={row.options} onChange={row.onChange} />
				</div>
			</div>
		);
	}

	return (
		<BaseNumberField.Root
			id={id}
			className={styles.row}
			value={row.value}
			min={row.min}
			max={row.max}
			format={NUMBER_FORMAT}
			locale={NUMBER_LOCALE}
			onValueChange={(next) => {
				if (next !== null) {
					row.onChange(next);
				}
			}}
		>
			{text}

			<div className={styles.rowNumber}>
				<NumberBox suffix={row.suffix} />
			</div>
		</BaseNumberField.Root>
	);
};

/**
 * A settings window: a search and the pages on the left, the open page's settings on the
 * right, one per row, in titled groups. Searching shows the settings of every page that
 * match, by their label or their keywords, under their page's name.
 */
export const SettingsDialog = ({
	open,
	onOpenChange,
	title,
	searchLabel,
	pages,
	note,
	resetAll,
	danger,
}: ISettingsDialogProps) => {
	const [pageId, setPageId] = useState(pages[0]?.id ?? "");
	const [query, setQuery] = useState("");
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	const isSearching = words.length > 0;
	const shown = (isSearching ? pages : pages.filter((page) => page.id === pageId))
		.map((page) => ({
			...page,
			groups: page.groups
				.map((group) => ({
					...group,
					rows: isSearching ? group.rows.filter((row) => matches(row, words)) : group.rows,
				}))
				.filter((group) => group.rows.length > 0),
		}))
		.filter((page) => page.groups.length > 0);

	return (
		<Dialog open={open} onOpenChange={onOpenChange} title={title} closeLabel="Done" wide>
			<div className={styles.columns}>
				<nav className={styles.nav}>
					<div className={styles.search}>
						<SearchField
							label={searchLabel}
							placeholder={searchLabel}
							value={query}
							onChange={setQuery}
						/>
					</div>

					<ul className={styles.pages}>
						{pages.map((page) => (
							<li key={page.id}>
								<button
									type="button"
									className={styles.page}
									aria-current={!isSearching && page.id === pageId ? "page" : undefined}
									onClick={() => {
										setQuery("");
										setPageId(page.id);
									}}
								>
									{page.label}
								</button>
							</li>
						))}
					</ul>

					<div className={styles.foot}>
						{note && <p className={styles.note}>{note}</p>}

						{resetAll && (
							<Button size="sm" block disabled={!resetAll.isChanged} onClick={resetAll.onReset}>
								{resetAll.label}
							</Button>
						)}

						{danger && (
							<Button size="sm" block variant="danger" onClick={danger.onClick}>
								{danger.label}
							</Button>
						)}
					</div>
				</nav>

				<div className={styles.content}>
					{shown.length === 0 && <p className={styles.empty}>No matching settings.</p>}

					{shown.map((page) => (
						<section key={page.id} className={styles.pageBody}>
							{isSearching ? (
								<h3 className={styles.pageTitle}>{page.label}</h3>
							) : (
								<Unseen as="h3">{page.label}</Unseen>
							)}

							{page.groups.map((group) => (
								<div key={group.title} className={styles.group}>
									<h4 className={styles.groupTitle}>{group.title}</h4>

									{group.rows.map((row) => (
										<SettingsRow key={row.label} row={row} />
									))}
								</div>
							))}

							{page.reset && !isSearching && (
								<div className={styles.pageActions}>
									<Button size="sm" disabled={!page.reset.isChanged} onClick={page.reset.onReset}>
										{`Reset ${page.label}`}
									</Button>
								</div>
							)}
						</section>
					))}
				</div>
			</div>
		</Dialog>
	);
};

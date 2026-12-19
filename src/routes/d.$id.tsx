import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { openOnArrival } from "#/editor/persistence";
import { fetchSharedDoc, ShareError } from "#/editor/userDocs";
import { APP_NAME } from "#/lib/app";
import { Button } from "#/ui/kit";
import styles from "#/ui/SharedDocPage.module.css";

// A document shared by link: /d/<id>. It reads the document from the site, hands it to the editor
// and goes to the editor's own page; one that can't be read says why. Never offered to search
// engines: what's shared by link is the sharer's, not the site's.
export const Route = createFileRoute("/d/$id")({
	ssr: false,
	head: () => ({
		meta: [
			{ title: `Shared document · ${APP_NAME}` },
			{ name: "robots", content: "noindex, nofollow" },
		],
	}),
	component: SharedDocPage,
});

function SharedDocPage() {
	const { id } = Route.useParams();
	const navigate = useNavigate();
	const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
	const [failure, setFailure] = useState<string | null>(null);
	useEffect(() => {
		let isCurrent = true;
		fetchSharedDoc(id, (left) => {
			if (isCurrent) {
				setSecondsLeft(left);
			}
		})
			.then((doc) => {
				if (isCurrent) {
					openOnArrival(doc);
					navigate({ to: "/", replace: true });
				}
			})
			.catch((error: unknown) => {
				if (isCurrent) {
					setFailure(error instanceof ShareError ? error.message : "It couldn't be opened.");
				}
			});
		return () => {
			isCurrent = false;
		};
	}, [id, navigate]);
	return (
		<main className={styles.page} data-shared-doc="">
			{failure ? (
				<>
					<h1 className={styles.title}>This link doesn't open</h1>

					<p className={styles.text}>{failure}</p>

					<Button variant="primary" onClick={() => navigate({ to: "/", replace: true })}>
						Go to the editor
					</Button>
				</>
			) : (
				<>
					<h1 className={styles.title}>Opening the shared document…</h1>

					{secondsLeft !== null && (
						<p className={styles.text}>
							{`Not here yet: a link shared moments ago can take up to a minute to reach everywhere. Trying again (${secondsLeft} s left).`}
						</p>
					)}
				</>
			)}
		</main>
	);
}

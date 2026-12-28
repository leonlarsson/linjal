import { useEffect, useState } from "react";

import { blocksFor } from "#/doc/pixels/block/blockLoader";
import { pictureOf, pictureUrl } from "#/doc/pixels/picture/draw";
import { type IPixelScene } from "#/doc/pixels/scenes/sceneParts";
import { startDoc } from "#/editor/keeping/saving";
import { closeBrowserIfNarrow } from "#/editor/pixels/browser";
import { enterPixels } from "#/editor/pixels/pictures";
import { matchesFilter } from "#/lib/matchesFilter";
import { PictureTile, Section } from "#/ui/kit";

import { Found } from "./Things";

import styles from "../PixelBrowser.module.css";

type TScenes = typeof import("#/doc/pixels/scenes");

let scenes: Promise<TScenes> | null = null;

const loadScenes = () => {
	scenes ??= import("#/doc/pixels/scenes");

	return scenes;
};

const scenePictures = new Map<string, Promise<string>>();

const pictureOfScene = ({ id, make }: IPixelScene) => {
	let picture = scenePictures.get(id);

	if (!picture) {
		const pixels = make();
		picture = blocksFor({ shapes: [{ pixels }] }).then(() => pictureUrl(pictureOf(pixels)));
		scenePictures.set(id, picture);
	}

	return picture;
};

const ScenePicture = ({ scene }: { scene: IPixelScene }) => {
	const [url, setUrl] = useState<string>();
	useEffect(() => {
		let isShown = true;
		void pictureOfScene(scene).then((made) => isShown && setUrl(made));

		return () => {
			isShown = false;
		};
	}, [scene]);

	return url ? (
		<img className={styles.scene} src={url} alt="" />
	) : (
		<span className={styles.scene} />
	);
};

export const Scenes = ({ query }: { query: string }) => {
	const [loaded, setLoaded] = useState<TScenes | null>(null);
	useEffect(() => {
		let isShown = true;
		void loadScenes().then((made) => isShown && setLoaded(made));

		return () => {
			isShown = false;
		};
	}, []);
	const found = (loaded?.PIXEL_SCENES ?? []).filter(({ name, tags }) =>
		matchesFilter(`${name} ${tags} scene`, query),
	);
	const tiles = (
		<div className={styles.scenes}>
			{found.map((scene) => (
				<PictureTile
					key={scene.id}
					name={scene.name}
					label={`Open ${scene.name} as a new document`}
					isPicked={false}
					onPick={() => {
						const doc = loaded?.docOfScene(scene);

						if (doc) {
							void startDoc(doc, { isFresh: true, then: () => enterPixels() });
							closeBrowserIfNarrow();
						}
					}}
				>
					<ScenePicture scene={scene} />
				</PictureTile>
			))}
		</div>
	);

	if (query) {
		return found.length > 0 ? (
			<Found name="Scenes" count={found.length}>
				{tiles}
			</Found>
		) : null;
	}

	return (
		<Section
			title="Scenes"
			id="pixel-browser.scenes"
			summary={String(found.length)}
			defaultOpen={false}
		>
			{tiles}
		</Section>
	);
};

/** Where the picture of a ready-made gradient is, made by `scripts/bake-gradients.mjs`. */
export const pictureOfReady = (id: string) => `/gradients/${id}.webp`;

/** A larger one, of those that are as large as four on the start page. */
export const wallPictureOf = (id: string) => `/gradients/wall/${id}.webp`;

/** A large one, of those the start page may open on. */
export const heroPictureOf = (id: string) => `/gradients/hero/${id}.webp`;

/**
 * The GitHub Pages preview is a static copy of the public pages
 * (scripts/build-preview.mjs). Both values are unset in the real app.
 */
export const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1";

/** Path to a file in public/, which on Pages sits under the repository name. */
export const asset = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;

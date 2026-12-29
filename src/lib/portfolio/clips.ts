import type { Project } from "./schema";

export type Clip = { url: string; poster: string; title: string };
export function projectClips(project: Project): Clip[] {
  return [
    ...(project.previewVideo ? [{ url: project.previewVideo, poster: project.previewPoster ?? "", title: project.previewTitle ?? "" }] : []),
    ...(project.videoGallery ?? []),
  ];
}

export function clipFields([lead, ...videoGallery]: Clip[]) {
  return { previewVideo: lead?.url ?? "", previewPoster: lead?.poster ?? "", previewTitle: lead?.title ?? "", videoGallery };
}

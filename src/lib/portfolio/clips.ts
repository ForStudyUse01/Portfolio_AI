import type { Project } from "./schema";

export type Trim = { start: number; end: number };
export type Clip = { url: string; poster: string; title: string; trim?: Trim };

export function playbackRange(duration: number, trim?: Trim): Trim {
  if (!Number.isFinite(duration)) return { start: 0, end: 0 };
  if (!trim || trim.start >= duration || trim.end <= trim.start) return { start: 0, end: duration };
  return { start: trim.start, end: Math.min(duration, trim.end) };
}
export function projectClips(project: Project): Clip[] {
  return [
    ...(project.previewVideo ? [{ url: project.previewVideo, poster: project.previewPoster ?? "", title: project.previewTitle ?? "", ...(project.previewTrim ? { trim: project.previewTrim } : {}) }] : []),
    ...(project.videoGallery ?? []),
  ];
}

export function clipFields([lead, ...videoGallery]: Clip[]) {
  return { previewVideo: lead?.url ?? "", previewPoster: lead?.poster ?? "", previewTitle: lead?.title ?? "", previewTrim: lead?.trim, videoGallery };
}

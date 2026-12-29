import { it, expect } from "vitest";
import { videoType } from "@/lib/video";
import { clipFields, playbackRange, projectClips, visibleChapters } from "@/lib/portfolio/clips";
import { samplePortfolio } from "@/lib/portfolio/sample";
import { Project } from "@/lib/portfolio/schema";
import { buildPublicSnapshot } from "@/lib/portfolio/publish";

it("accepts MP4 and WebM headers and rejects arbitrary files", () => {
  expect(videoType(new TextEncoder().encode("0000ftypisom"))).toBe("video/mp4");
  expect(videoType(new Uint8Array([26,69,223,163,0,0,0,0,0,0,0,0]))).toBe("video/webm");
  expect(videoType(new Uint8Array(20))).toBeNull();
  expect(videoType(new Uint8Array())).toBeNull();
});

it("preserves posters and titles through a lead swap, removal and reload", () => {
  const project = samplePortfolio().projects[0]!;
  const clips = ["a","b"].map(title => ({ title, url: "https://example.org/"+title+".mp4", poster: "https://example.org/"+title+".jpg" }));
  const saved = Project.parse({ ...project, ...clipFields([...clips].reverse()) });
  expect(saved.previewTitle).toBe("b");
  expect(projectClips(saved)).toEqual([...clips].reverse());
  expect(projectClips({ ...saved, ...clipFields([]) })).toEqual([]);
  expect(Project.safeParse({ ...project, ...clipFields(Array(7).fill(clips[0])) }).success).toBe(false);
});

it("keeps older preview links playable and excludes hidden videos and posters", () => {
  const doc = samplePortfolio();
  const p = doc.projects[0]!;
  p.previewVideo = "https://example.org/legacy.mp4";
  expect(projectClips(p)[0]?.url).toBe(p.previewVideo);
  p.videoGallery = [{ title: "Teaser", url: "https://example.org/clip.mp4", poster: "https://example.org/poster.png" }];
  p.visible = false;
  doc.theme.videoPoster = "https://example.org/background.png";
  doc.theme.videoBackground = "off";
  expect(JSON.stringify(buildPublicSnapshot(doc))).not.toContain("example.org");
});

it("preserves clip trims through lead changes and bounds them to loaded video", () => {
  const project = samplePortfolio().projects[0]!;
  const clips = ["first", "second"].map((title, index) => ({
    title, poster: "", url: "https://example.org/" + title + ".mp4", trim: { start: index + 1, end: 5 },
  }));
  const saved = Project.parse({ ...project, ...clipFields(clips.toReversed()) });
  expect(projectClips(saved)).toEqual(clips.toReversed());
  expect(playbackRange(4, saved.previewTrim)).toEqual({ start: 2, end: 4 });
  expect(playbackRange(1, saved.previewTrim)).toEqual({ start: 0, end: 1 });
  expect(Project.safeParse({ ...saved, previewTrim: { start: 3, end: 2 } }).success).toBe(false);
});

it("moves captions and chapters with the lead clip and excludes markers outside the trim", () => {
  const project = samplePortfolio().projects[0]!;
  const clip = {
    url: "https://example.org/demo.mp4", poster: "", title: "Demo",
    captions: "WEBVTT\n\n00:01.000 --> 00:03.000\nDemo starts.\n",
    chapters: [{ time: 4, title: "End" }, { time: 0, title: "Intro" }, { time: 2, title: "Demo" }],
  };
  const saved = Project.parse({ ...project, ...clipFields([clip]) });
  expect(projectClips(saved)).toEqual([clip]);
  expect(visibleChapters(saved.previewChapters, { start: 1, end: 4 })).toEqual([{ time: 2, title: "Demo" }]);
  expect(Project.safeParse({ ...saved, previewCaptions: "<html>Invalid</html>" }).success).toBe(false);
});

import { z } from "zod";

/**
 * The portfolio document: the single source of truth shared by the database
 * layer, the templates, the editor and the AI change engine. Every field the AI
 * or a browser can write is constrained here; there is no free-form CSS or HTML.
 */

// Stored in the database, so ids stay stable when a design changes. Order is display order.
export const TEMPLATE_IDS = ["swiss", "obsidian", "minimal", "creative", "brutalist", "dossier", "timeline", "bento", "register", "gallery", "poster", "letter", "chapters", "journal", "blueprint", "signal", "pressbook", "field-journal", "title-sequence", "daylight"] as const;
export const TemplateId = z.enum(TEMPLATE_IDS);
export type TemplateId = z.infer<typeof TemplateId>;

export const FONT_PAIRS = ["template", "grotesk", "editorial", "geometric", "humanist", "technical"] as const;
export const FontPair = z.enum(FONT_PAIRS);
export type FontPair = z.infer<typeof FontPair>;

export const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a six digit hex colour");

/** Only web and mail links. Blocks javascript:, data: and friends. */
export function isSafeUrl(value: string): boolean {
  if (value === "") return true;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" || u.protocol === "mailto:";
  } catch {
    return false;
  }
}
export const SafeUrl = z.string().max(500).refine(isSafeUrl, "Links must start with https://, http:// or mailto:");

/** Stored image references: https URLs only. */
export const ImageUrl = z
  .string()
  .max(600)
  .refine((v) => v === "" || /^https?:\/\/[^\s"'()\\]+$/.test(v), "Invalid image URL");

export function isVideoUrl(value: string) {
  if (!value || /^\/files\/portfolio-videos\/[a-zA-Z0-9_-]+\/[a-f0-9-]+\.(mp4|webm)$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
}
const VideoUrl = z.string().max(500).refine(isVideoUrl, "Use a direct HTTPS video link.");

const VideoTrim = z.object({ start: z.number().min(0).max(86400), end: z.number().positive().max(86400) })
  .refine(trim => trim.end - trim.start >= .1, "Keep at least 0.1 seconds.").optional();

export const CaptionFile = z.string().max(16000).refine(value => {
  const text = value.replace(/^\uFEFF/, "");
  return /^WEBVTT(?:[^\S\r\n][^\r\n]*)?\r?\n/.test(text) &&
    /(?:^|\n)(?:\d{2,}:)?\d{2}:\d{2}\.\d{3}[ \t]+-->[ \t]+(?:\d{2,}:)?\d{2}:\d{2}\.\d{3}/.test(text);
}, "Choose a WebVTT file containing at least one timed cue.");
export const VideoChapters = z.array(z.object({
  time: z.number().min(0).max(86400),
  title: z.string().trim().min(1).max(80),
})).max(20);

const short = z.string().max(200);
const medium = z.string().max(600);
const long = z.string().max(4000);
/** Item ids become part of element ids, so keep them to a safe alphabet. */
export const ItemId = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);

export const ElementStyle = z
  .object({
    fontScale: z.number().min(0.6).max(1.8),
    weight: z.union([z.literal(300), z.literal(400), z.literal(500), z.literal(600), z.literal(700), z.literal(800)]),
    font: z.enum(["display", "body", "serif", "mono"]),
    italic: z.boolean(),
    tracking: z.enum(["tight", "normal", "wide"]),
    align: z.enum(["left", "center", "right"]),
    textColor: HexColor,
    background: HexColor,
    padding: z.enum(["compact", "normal", "roomy"]),
    corners: z.enum(["square", "soft", "round"]),
    columns: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    variant: z.enum(["default", "minimal", "outlined", "raised", "filled"]),
    animation: z.enum(["none", "fade", "rise", "lift"]),
    width: z.enum(["narrow", "normal", "wide"]),
  })
  .partial()
  .strict();
export type ElementStyle = z.infer<typeof ElementStyle>;

export const Theme = z
  .object({
    accent: HexColor.nullable(),
    background: HexColor.nullable(),
    fontPair: FontPair,
    density: z.enum(["compact", "normal", "airy"]),
    motion: z.enum(["none", "subtle", "lively"]),
    lighting: z.enum(["off", "cinematic", "amber", "moonlight"]).optional(),
    horizontalProjects: z.boolean().optional(),
    videoBackground: z.enum(["off", "aurora", "sunset", "custom"]).optional(),
    videoUrl: VideoUrl.optional(),
    videoPoster: ImageUrl.optional(),
    videoTrim: VideoTrim,
    videoPlayback: z.enum(["scroll", "loop"]).optional(),
    cinematicScroll: z.boolean().optional(),
    pointerEffects: z.boolean().optional(),
    pageTransitions: z.boolean().optional(),
    preloader: z.boolean().optional(),
    splitText: z.boolean().optional(),
    interactiveBackground: z.boolean().optional(),
    particles: z.boolean().optional(),
    liquidImages: z.boolean().optional(),
    cursorTrail: z.boolean().optional(),
    depth3d: z.boolean().optional(),
    scene3d: z.boolean(),
    backdrop: z.enum(["plain", "grid", "grain"]),
  })
  .strict();
export type Theme = z.infer<typeof Theme>;

export const LinkKind = z.enum(["github", "linkedin", "website", "twitter", "other"]);
export const SocialLink = z.object({ id: ItemId, kind: LinkKind, label: short, url: SafeUrl });
export type SocialLink = z.infer<typeof SocialLink>;

export const Profile = z.object({
  name: short,
  headline: medium,
  intro: long,
  about: long,
  location: short,
  email: z.string().max(200),
  phone: z.string().max(60),
  showEmail: z.boolean(),
  showPhone: z.boolean(),
  avatarUrl: ImageUrl,
  ctaLabel: z.string().max(60),
  links: z.array(SocialLink).max(12),
});
export type Profile = z.infer<typeof Profile>;

export const Project = z.object({
  id: ItemId,
  title: short,
  description: long,
  tech: z.array(z.string().max(60)).max(20),
  url: SafeUrl,
  repoUrl: SafeUrl,
  imageUrl: ImageUrl,
  model: z.object({
    url: z.string().max(600).regex(/^(?:https:\/\/[a-zA-Z0-9.:-]+\/storage\/v1\/object\/public|\/files)\/portfolio-models\/[a-zA-Z0-9_-]+\/[a-f0-9-]+\.glb$/),
    name: short,
    hotspots: z.array(z.object({
      mesh: z.number().int().min(0).max(1499),
      point: z.tuple([z.number(), z.number(), z.number()]),
      title: z.string().trim().min(1).max(80),
      description: z.string().trim().max(500),
    })).max(12).optional(),
    lighting: z.object({
      color: HexColor,
      background: HexColor,
      key: z.number().min(0).max(6),
      fill: z.number().min(0).max(5),
      ambient: z.number().min(0).max(4),
    }).optional(),
  }).optional(),
  previewVideo: VideoUrl.optional(),
  previewTitle: short.optional(),
  previewPoster: ImageUrl.optional(),
  previewTrim: VideoTrim,
  previewCaptions: CaptionFile.optional(),
  previewChapters: VideoChapters.optional(),
  videoGallery: z.array(z.object({
    url: VideoUrl.refine(Boolean), poster: ImageUrl, title: short, trim: VideoTrim, captions: CaptionFile.optional(), chapters: VideoChapters.optional(),
  })).max(5).optional(),
  caseStudy: z.object({ challenge: long, approach: long, outcome: long }).optional(),
  gallery: z.array(ImageUrl.refine(Boolean)).max(5).optional(),
  source: z.enum(["manual", "resume", "github"]),
  githubRepoId: z.number().int().nullable(),
  isPrivate: z.boolean(),
  visible: z.boolean(),
});
export type Project = z.infer<typeof Project>;

export const Experience = z.object({
  id: ItemId,
  kind: z.enum(["work", "internship"]),
  role: short,
  organization: short,
  location: short,
  start: z.string().max(40),
  end: z.string().max(40),
  highlights: z.array(medium).max(12),
});
export type Experience = z.infer<typeof Experience>;

export const Education = z.object({
  id: ItemId,
  institution: short,
  qualification: short,
  field: short,
  start: z.string().max(40),
  end: z.string().max(40),
  details: medium,
});
export type Education = z.infer<typeof Education>;

export const SkillGroup = z.object({ id: ItemId, name: short, items: z.array(z.string().max(60)).max(60) });
export type SkillGroup = z.infer<typeof SkillGroup>;

export const Credential = z.object({ id: ItemId, name: short, issuer: short, date: z.string().max(40), url: SafeUrl });
export type Credential = z.infer<typeof Credential>;

export const Achievement = z.object({ id: ItemId, text: medium });
export type Achievement = z.infer<typeof Achievement>;

export const SECTION_TYPES = [
  "hero",
  "intro",
  "about",
  "skills",
  "projects",
  "experience",
  "education",
  "certifications",
  "achievements",
  "contact",
  "custom",
] as const;
export const SectionType = z.enum(SECTION_TYPES);
export type SectionType = z.infer<typeof SectionType>;

export const Section = z.object({
  id: ItemId,
  type: SectionType,
  title: short,
  visible: z.boolean(),
  /** Only used by custom sections. Plain text; blank lines separate paragraphs. */
  body: long,
});
export type Section = z.infer<typeof Section>;

export const PortfolioDoc = z.object({
  schemaVersion: z.literal(1),
  templateId: TemplateId,
  theme: Theme,
  profile: Profile,
  sections: z.array(Section).min(1).max(30),
  projects: z.array(Project).max(40),
  experience: z.array(Experience).max(30),
  education: z.array(Education).max(15),
  skills: z.array(SkillGroup).max(15),
  certifications: z.array(Credential).max(30),
  achievements: z.array(Achievement).max(30),
  styles: z.record(z.string().max(120), ElementStyle),
});
export type PortfolioDoc = z.infer<typeof PortfolioDoc>;

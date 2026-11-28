import { z } from "zod";

const s = (max = 200) => z.string().max(max).default("");
const list = <T extends z.ZodType>(item: T, max: number) => z.array(item).max(max).default([]);

export const ResumeExtraction = z.object({
  name: s(),
  email: s(),
  phone: s(60),
  location: s(),
  headline: s(600),
  summary: s(3000),
  links: list(z.object({ label: s(60), url: s(500) }), 12),
  education: list(z.object({ institution: s(), qualification: s(), field: s(), start: s(40), end: s(40), details: s(600) }), 12),
  experience: list(
    z.object({
      kind: z.enum(["work", "internship"]).default("work"),
      role: s(),
      organization: s(),
      location: s(),
      start: s(40),
      end: s(40),
      highlights: list(s(600), 12),
    }),
    25,
  ),
  skills: list(z.string().max(60), 60),
  languages: list(z.string().max(60), 40),
  tools: list(z.string().max(60), 60),
  projects: list(z.object({ title: s(), description: s(2000), tech: list(z.string().max(60), 20), url: s(500) }), 30),
  certifications: list(z.object({ name: s(), issuer: s(), date: s(40) }), 25),
  achievements: list(z.string().max(600), 25),
  /** Things the user should double-check or fill in. */
  uncertain: list(z.string().max(300), 60),
});
export type ResumeExtraction = z.infer<typeof ResumeExtraction>;

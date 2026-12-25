import { ResumeExtraction } from "./schema";

/**
 * Rule-based reader used only by the development mock provider. It copies text
 * from recognised headings and never writes anything of its own.
 */
const HEADINGS: [string, RegExp][] = [
  ["summary", /^(professional )?(summary|profile|objective|about( me)?)$/],
  ["experience", /^(work |professional |relevant )?(experience|employment)( history)?$/],
  ["internships", /^internships?$/],
  ["education", /^education(al background)?$/],
  ["skills", /^(technical )?skills( and tools)?$/],
  ["languages", /^programming languages$/],
  ["tools", /^(frameworks?( and tools)?|tools( and technologies)?|technologies)$/],
  ["projects", /^(personal |academic |selected )?projects$/],
  ["certifications", /^(certifications?|licen[cs]es( and certifications)?)$/],
  ["achievements", /^(achievements|awards|honou?rs)( and awards)?$/],
];

const DATE = /((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{4}|\d{4})\s*(?:[-–—]|to)\s*(present|current|(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? )?\d{4})/i;

const bulletless = (line: string) => line.replace(/^[•●▪*\-–]\s*/, "").trim();
const isBullet = (line: string) => /^[•●▪*\-–]\s*/.test(line);
const splitList = (lines: string[]) =>
  lines
    .flatMap((l) => bulletless(l).replace(/^[^:]{1,30}:/, "").split(/[,;|•]/))
    .map((x) => x.trim())
    .filter((x) => x && x.length <= 60);

/** A "Name - what it does" line, the usual way a project is written in one line. */
const TITLED = /^[^.]{2,60}?(\s+[-–—|]\s+|\s*[–—|:]\s+)/;

/** `listed`: once an entry is a titled one-liner, the next titled line starts a new entry. */
function entries(lines: string[], listed?: RegExp) {
  const blocks: { head: string[]; bullets: string[]; start: string; end: string }[] = [];
  for (const line of lines) {
    const current = blocks[blocks.length - 1];
    if (isBullet(line)) {
      current?.bullets.push(bulletless(line).slice(0, 600));
      continue;
    }
    const date = line.match(DATE);
    const rest = line.replace(DATE, "").replace(/[|,(\s–—-]+$|\)$/g, "").trim();
    const nextInList = listed?.test(rest) && listed.test(current?.head[0] ?? "");
    if (!current || current.bullets.length || nextInList) blocks.push({ head: [], bullets: [], start: "", end: "" });
    const target = blocks[blocks.length - 1];
    if (date) [target.start, target.end] = [date[1], date[2]];
    if (rest) target.head.push(rest.slice(0, 200));
  }
  return blocks.filter((b) => b.head.length);
}

export function heuristicExtract(text: string): ResumeExtraction {
  const sections: Record<string, string[]> = { top: [] };
  let current = "top";
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const key = line.toLowerCase().replace(/&/g, "and").replace(/[:\s]+$/, "");
    const heading = HEADINGS.find(([, pattern]) => pattern.test(key));
    if (heading) {
      current = heading[0];
      sections[current] ??= [];
    } else sections[current].push(line);
  }

  const top = sections.top;
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+\w/)?.[0] ?? "";
  const phone = top.join(" ").match(/\+?\d[\d\s().-]{8,}\d/)?.[0]?.trim() ?? "";
  const urls = [...new Set(text.match(/\b(?:https?:\/\/)?(?:www\.)?(?:github|linkedin)\.com\/[\w\-./]+[\w/]/gi) ?? [])];
  const plain = top.filter((l) => !l.includes("@") && !/https?:|\.com\/|\d{6}/.test(l));

  const experience = (kind: "work" | "internship", lines: string[] = []) =>
    entries(lines).map((b) => {
      const [first, second = ""] = b.head;
      const parts = first.split(/\s+(?:at|@)\s+|\s*[|,–—]\s*/).filter(Boolean);
      return {
        kind: kind === "work" && /intern/i.test(first) ? ("internship" as const) : kind,
        role: parts[0] ?? "",
        organization: parts[1] ?? second,
        location: "",
        start: b.start,
        end: b.end,
        highlights: b.bullets.slice(0, 12),
      };
    });

  return ResumeExtraction.parse({
    name: (plain[0] ?? "").slice(0, 200),
    headline: (plain[1] ?? "").slice(0, 600),
    email,
    phone,
    summary: (sections.summary ?? []).join(" ").slice(0, 3000),
    links: urls.slice(0, 12).map((url) => ({
      label: /github/i.test(url) ? "GitHub" : "LinkedIn",
      url: /^https?:/i.test(url) ? url : `https://${url}`,
    })),
    experience: [...experience("work", sections.experience), ...experience("internship", sections.internships)],
    education: entries(sections.education ?? []).map((b) => ({
      institution: b.head[0],
      qualification: b.head[1] ?? "",
      start: b.start,
      end: b.end,
      details: b.bullets.join(" ").slice(0, 600),
    })),
    skills: splitList(sections.skills ?? []).slice(0, 60),
    languages: splitList(sections.languages ?? []).slice(0, 40),
    tools: splitList(sections.tools ?? []).slice(0, 60),
    projects: entries(sections.projects ?? [], TITLED).map((b) => {
      const [title, ...rest] = b.head[0].split(/\s+[-–—|]\s+|\s*[–—|:]\s+/);
      return { title, description: [rest.join(" "), ...b.head.slice(1), ...b.bullets].filter(Boolean).join(" ").slice(0, 2000) };
    }),
    certifications: (sections.certifications ?? []).map((l) => ({ name: bulletless(l).slice(0, 200) })).slice(0, 25),
    achievements: (sections.achievements ?? []).map((l) => bulletless(l).slice(0, 600)).slice(0, 25),
  });
}

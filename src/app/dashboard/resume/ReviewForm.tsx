"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Field, Input, Notice, Textarea } from "@/components/ui";
import type { ResumeExtraction } from "@/lib/resume/schema";

type Key = "education" | "experience" | "projects" | "certifications";

const SCALARS = [
  ["name", "Name", 200],
  ["email", "Email", 200],
  ["phone", "Phone", 60],
  ["location", "Location", 200],
  ["headline", "Professional headline", 600],
] as const;

const LABELS: Record<string, string> = {
  institution: "Institution", qualification: "Qualification", field: "Field of study", start: "Start", end: "End", details: "Details",
  role: "Role", organization: "Organisation", location: "Location", title: "Title", description: "Description", url: "Link",
  name: "Name", issuer: "Issuer", date: "Date", label: "Label",
};

/** Every extracted fact is editable and removable before it is applied. */
export function ReviewForm({ extraction, applying, onApply }: { extraction: ResumeExtraction; applying: boolean; onApply: (x: ResumeExtraction) => void }) {
  const [data, setData] = useState(extraction);

  function group(key: Key, title: string, titleOf: (item: Record<string, unknown>) => string) {
    const items = data[key] as unknown as Record<string, unknown>[];
    const write = (next: Record<string, unknown>[]) => setData({ ...data, [key]: next });
    return (
      <fieldset className="space-y-2">
        <legend className="font-display text-lg font-semibold">{title}</legend>
        {!items.length && <p className="text-sm text-muted">Nothing found. You can add it later in the editor.</p>}
        {items.map((item, index) => (
          <details key={index} className="rounded-control border border-line px-3 py-1">
            <summary className="cursor-pointer py-1.5 text-sm font-medium">{titleOf(item) || "Untitled"}</summary>
            <div className="grid gap-3 py-2 sm:grid-cols-2">
              {Object.entries(item)
                .filter(([field]) => field in LABELS)
                .map(([field, value]) => (
                  <Field key={field} label={LABELS[field]} className={field === "description" || field === "details" ? "sm:col-span-2" : undefined}>
                    {field === "description" || field === "details" ? (
                      <Textarea value={String(value)} onChange={(e) => write(items.map((x, i) => (i === index ? { ...x, [field]: e.target.value } : x)))} />
                    ) : (
                      <Input value={String(value)} onChange={(e) => write(items.map((x, i) => (i === index ? { ...x, [field]: e.target.value } : x)))} />
                    )}
                  </Field>
                ))}
              {Array.isArray(item.highlights) && (
                <Field label="Highlights, one per line" className="sm:col-span-2">
                  <Textarea
                    defaultValue={(item.highlights as string[]).join("\n")}
                    onBlur={(e) => write(items.map((x, i) => (i === index ? { ...x, highlights: e.target.value.split("\n").map((l) => l.trim()).filter(Boolean) } : x)))}
                  />
                </Field>
              )}
              <div className="sm:col-span-2">
                <Button size="sm" variant="ghost" onClick={() => write(items.filter((_, i) => i !== index))}>
                  <Trash2 /> Remove
                </Button>
              </div>
            </div>
          </details>
        ))}
      </fieldset>
    );
  }

  const words = (key: "skills" | "languages" | "tools", label: string) => (
    <Field label={label} hint="Separate with commas.">
      <Textarea defaultValue={data[key].join(", ")} onBlur={(e) => setData((d) => ({ ...d, [key]: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) }))} />
    </Field>
  );

  return (
    <form
      className="mt-6 space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        onApply({ ...data, uncertain: [] });
      }}
    >
      <h2 className="text-2xl font-semibold">Check what we found</h2>
      {data.uncertain.length > 0 && (
        <Notice tone="warning">
          <p className="font-semibold">Please confirm these</p>
          <ul className="mt-1 list-disc pl-4">
            {data.uncertain.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </Notice>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {SCALARS.map(([key, label, max]) => (
          <Field key={key} label={label} className={key === "headline" ? "sm:col-span-2" : undefined} hint={data[key] ? undefined : "Missing"}>
            <Input value={data[key]} maxLength={max} onChange={(e) => setData({ ...data, [key]: e.target.value })} />
          </Field>
        ))}
        <Field label="Professional summary" className="sm:col-span-2">
          <Textarea value={data.summary} maxLength={3000} onChange={(e) => setData({ ...data, summary: e.target.value })} />
        </Field>
      </div>
      {group("experience", "Work and internships", (i) => [i.role, i.organization].filter(Boolean).join(", "))}
      {group("education", "Education", (i) => String(i.institution))}
      {group("projects", "Projects", (i) => String(i.title))}
      {group("certifications", "Certifications", (i) => String(i.name))}
      <div className="space-y-3">
        {words("languages", "Programming languages")}
        {words("tools", "Frameworks and tools")}
        {words("skills", "Skills")}
        <Field label="Achievements, one per line">
          <Textarea defaultValue={data.achievements.join("\n")} onBlur={(e) => setData((d) => ({ ...d, achievements: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) }))} />
        </Field>
        <Field label="Social links, one per line">
          <Textarea
            defaultValue={data.links.map((l) => l.url).join("\n")}
            onBlur={(e) =>
              setData((d) => ({
                ...d,
                links: e.target.value
                  .split("\n")
                  .map((url) => url.trim())
                  .filter(Boolean)
                  .map((url) => ({ url, label: /github/i.test(url) ? "GitHub" : /linkedin/i.test(url) ? "LinkedIn" : "Website" })),
              }))
            }
          />
        </Field>
      </div>
      <Button type="submit" size="lg" loading={applying}>
        Add to my portfolio
      </Button>
    </form>
  );
}

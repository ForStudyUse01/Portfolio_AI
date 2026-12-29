"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button, EditSummary, Field, Input, Select, Switch, Textarea } from "@/components/ui";
import { message } from "@/lib/client";
import { cn } from "@/lib/cn";
import { MAX_IMAGE_BYTES } from "@/lib/files";
import { newId } from "@/lib/portfolio/defaults";
import { isSafeUrl, isVideoUrl, type PortfolioDoc } from "@/lib/portfolio/schema";
import { clipFields, projectClips } from "@/lib/portfolio/clips";
import { ModelEditor } from "./ModelEditor";
import { VideoEditor } from "./VideoEditor";
import { apiBackend, type EditorBackend } from "./backend";
import type { Commit } from "./StylePanel";

const IconButton = ({ label, ...props }: React.ComponentProps<typeof Button> & { label: string }) => (
  <Button variant="ghost" size="icon" aria-label={label} title={label} {...props} />
);

function move<T>(list: T[], from: number, by: number): T[] {
  const to = from + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function SectionsPanel({
  doc,
  commit,
  selected,
  onSelect,
}: {
  doc: PortfolioDoc;
  commit: Commit;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const sections = doc.sections;
  const update = (next: PortfolioDoc["sections"], label: string, key?: string) => commit({ ...doc, sections: next }, label, key);

  return (
    <div>
      <ul className="space-y-1">
        {sections.map((s, i) => (
          <li key={s.id} className={cn("flex items-center gap-1 rounded-control", selected === s.id && "bg-cobalt-wash")}>
            <button type="button" className={cn("min-w-0 flex-1 truncate px-2 py-2 text-left text-sm", !s.visible && "text-muted line-through")} onClick={() => onSelect(s.id)}>
              {s.type === "hero" ? "Hero" : s.title || "Untitled"}
            </button>
            <IconButton label={`Move ${s.title} up`} disabled={i === 0} onClick={() => update(move(sections, i, -1), `Moved ${s.title} up`)}>
              <ArrowUp />
            </IconButton>
            <IconButton label={`Move ${s.title} down`} disabled={i === sections.length - 1} onClick={() => update(move(sections, i, 1), `Moved ${s.title} down`)}>
              <ArrowDown />
            </IconButton>
            <IconButton
              label={s.visible ? `Hide ${s.title}` : `Show ${s.title}`}
              aria-pressed={!s.visible}
              onClick={() => update(sections.map((x) => (x.id === s.id ? { ...x, visible: !x.visible } : x)), `${s.visible ? "Hid" : "Showed"} ${s.title}`)}
            >
              {s.visible ? <Eye /> : <EyeOff />}
            </IconButton>
            {s.type === "custom" && (
              <IconButton
                label={`Delete ${s.title}`}
                onClick={() => {
                  const styles = Object.fromEntries(Object.entries(doc.styles).filter(([k]) => k.split(".")[0] !== s.id));
                  commit({ ...doc, styles, sections: sections.filter((x) => x.id !== s.id) }, `Deleted ${s.title}`);
                }}
              >
                <Trash2 />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        disabled={sections.length >= 30}
        onClick={() => {
          const id = newId("custom");
          const contact = sections.findIndex((s) => s.type === "contact");
          const next = [...sections];
          next.splice(contact < 0 ? next.length : contact, 0, { id, type: "custom", title: "New section", visible: true, body: "" });
          update(next, "Added a section");
          onSelect(id);
        }}
      >
        <Plus /> Add custom section
      </Button>
    </div>
  );
}

/** A URL field that only commits values the portfolio schema accepts. */
function UrlInput({ value, onCommit, label, video = false }: { video?: boolean; value: string; onCommit: (v: string) => void; label: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;
  const valid = video ? isVideoUrl : isSafeUrl;
  const bad = !valid(shown);
  return (
    <Field label={label} error={bad ? (video ? "Use a direct HTTPS video link." : "Start with https:// or mailto:") : undefined}>
      <Input
        type="url"
        value={shown}
        placeholder="https://"
        maxLength={500}
        aria-invalid={bad}
        onChange={(e) => {
          setDraft(e.target.value);
          if (valid(e.target.value)) onCommit(e.target.value);
        }}
        onBlur={() => setDraft(null)}
      />
    </Field>
  );
}

function ImageField({ label, value, backend, onChange, remaining = 1 }: {
  label: string;
  value: string;
  backend: EditorBackend;
  onChange: (urls: string[]) => void;
  remaining?: number;
}) {
  const [busy, setBusy] = useState(false);
  // Uploads can finish after another edit. Only commit through the latest mounted field.
  const latest = useRef<{ onChange: typeof onChange; remaining: number } | null>(null);
  useLayoutEffect(() => {
    latest.current = { onChange, remaining };
    return () => { latest.current = null; };
  });
  return (
    <div className="space-y-1.5 text-sm">
      <span className="block font-medium">{label}</span>
      <div className="flex items-center gap-3">
        {value && <img src={value} alt="" className="size-12 rounded-control object-cover" />}
        <input
          type="file"
          aria-label={label}
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          multiple={remaining > 1}
          className="w-full min-w-0 text-sm"
          onChange={async (e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (!files.length) return;
            if (files.length > remaining) return void toast.error(`Choose at most ${remaining} images.`);
            if (files.some((f) => f.size > MAX_IMAGE_BYTES)) return void toast.error("Images must be 2 MB or smaller.");
            setBusy(true);
            const urls: string[] = [];
            try {
              for (const file of files) {
                urls.push(await backend.uploadImage(file));
                if (!latest.current) break;
              }
            } catch (error) {
              toast.error(message(error));
            } finally {
              const current = latest.current;
              if (urls.length) {
                if (!current || urls.length > current.remaining) {
                  toast.error("The image field changed during upload. Check the gallery and try again.");
                } else {
                  current.onChange(urls);
                  if (urls.length === files.length) toast.success(urls.length === 1 ? "Image uploaded" : `${urls.length} images uploaded`);
                  else toast.info(`Added ${urls.length} of ${files.length} images. Retry the remaining files.`);
                }
              }
              setBusy(false);
            }
          }}
        />
      </div>
      {busy && <p role="status" className="text-muted">Uploading…</p>}
      {value && (
        <button type="button" className="text-muted underline" onClick={() => onChange([])}>
          Remove image
        </button>
      )}
    </div>
  );
}

const Group = ({ title, count, open, children }: { title: string; count?: number; open?: boolean; children: React.ReactNode }) => (
  <details open={open} className="border-b border-line py-2">
    <summary className="cursor-pointer py-1 font-display font-semibold">
      {title}
      {count !== undefined && <span className="ml-2 font-sans text-sm font-normal text-muted">{count}</span>}
    </summary>
    <div className="space-y-3 pb-2 pt-3">{children}</div>
  </details>
);

type ListKey = "projects" | "experience" | "education" | "skills" | "certifications" | "achievements";

export function ContentPanel({ doc, commit, backend }: { doc: PortfolioDoc; commit: Commit; backend: EditorBackend }) {
  const p = doc.profile;
  const setProfile = (patch: Partial<PortfolioDoc["profile"]>, key: string) =>
    commit({ ...doc, profile: { ...p, ...patch } }, `Edited ${key}`, `profile:${key}`);

  function list<K extends ListKey>(key: K, title: string, create: () => PortfolioDoc[K][number], max: number, name: (i: PortfolioDoc[K][number]) => string, form: (item: PortfolioDoc[K][number], set: (patch: Partial<PortfolioDoc[K][number]>, field: string) => void) => React.ReactNode) {
    const items = doc[key] as PortfolioDoc[K][number][];
    const write = (next: PortfolioDoc[K][number][], label: string, mergeKey?: string) => commit({ ...doc, [key]: next }, label, mergeKey);
    return (
      <Group title={title} count={items.length}>
        {items.map((item, index) => (
          <details key={item.id} className="group rounded-control border border-line px-2">
            <EditSummary>{name(item) || "Untitled"}</EditSummary>
            <div className="space-y-3 py-2">
              {form(item, (patch, field) =>
                write(items.map((x) => (x.id === item.id ? { ...x, ...patch } : x)), `Edited ${title.toLowerCase()}`, `${key}:${item.id}:${field}`),
              )}
              <div className="flex justify-end gap-1">
                <IconButton label="Move up" disabled={index === 0} onClick={() => write(move(items, index, -1), `Reordered ${title.toLowerCase()}`)}>
                  <ArrowUp />
                </IconButton>
                <IconButton label="Move down" disabled={index === items.length - 1} onClick={() => write(move(items, index, 1), `Reordered ${title.toLowerCase()}`)}>
                  <ArrowDown />
                </IconButton>
                <IconButton label="Delete" onClick={() => write(items.filter((x) => x.id !== item.id), `Deleted from ${title.toLowerCase()}`)}>
                  <Trash2 />
                </IconButton>
              </div>
            </div>
          </details>
        ))}
        <Button variant="secondary" size="sm" disabled={items.length >= max} onClick={() => write([...items, create()], `Added to ${title.toLowerCase()}`)}>
          <Plus /> Add
        </Button>
      </Group>
    );
  }

  const text = (label: string, value: string, onChange: (v: string) => void, max = 200) => (
    <Field label={label}>
      <Input value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
  const area = (label: string, value: string, onChange: (v: string) => void, max = 4000) => (
    <Field label={label}>
      <Textarea value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
  /** Comma or line separated lists keep empty trailing entries while typing. */
  const joined = (label: string, value: string[], separator: "," | "\n", onChange: (v: string[]) => void) => (
    <Field label={label} hint={separator === "," ? "Separate with commas." : "One per line."}>
      <Textarea
        // Remount when the value changes elsewhere (undo, restore), so the box is never stale.
        key={value.join("\u0000")}
        defaultValue={value.join(separator === "," ? ", " : "\n")}
        onBlur={(e) => {
          const next = e.target.value.split(separator).map((x) => x.trim()).filter(Boolean);
          if (next.join("\u0000") !== value.join("\u0000")) onChange(next);
        }}
      />
    </Field>
  );

  return (
    <div>
      <Group title="About you" open>
        {text("Name", p.name, (name) => setProfile({ name }, "name"))}
        {area("Headline", p.headline, (headline) => setProfile({ headline }, "headline"), 600)}
        {area("Introduction", p.intro, (intro) => setProfile({ intro }, "introduction"))}
        {area("About me", p.about, (about) => setProfile({ about }, "about"))}
        {text("Location", p.location, (location) => setProfile({ location }, "location"))}
        {text("Hero button label", p.ctaLabel, (ctaLabel) => setProfile({ ctaLabel }, "button"), 60)}
        <Field label="Video background">
          <Select value={doc.theme.videoBackground ?? "off"} onChange={(e) =>
            commit({ ...doc, theme: { ...doc.theme, videoBackground: e.target.value as PortfolioDoc["theme"]["videoBackground"] } }, "Changed video background")
          }>
            <option value="off">Off</option>
            <option value="aurora">Aurora</option>
            <option value="sunset">Amber silk</option>
            <option value="custom">Upload or link a video</option>
          </Select>
        </Field>
        {doc.theme.videoBackground === "custom" && (
          <>
            <UrlInput video label="Background video URL" value={doc.theme.videoUrl ?? ""} onCommit={(videoUrl) =>
              commit({ ...doc, theme: { ...doc.theme, videoUrl, videoPoster: "", videoTrim: undefined } }, "Changed video link", "theme:videoUrl")} />
            <VideoEditor backend={backend} background clips={doc.theme.videoUrl ? [{ url: doc.theme.videoUrl, poster: doc.theme.videoPoster ?? "", title: "", trim: doc.theme.videoTrim }] : []}
              onChange={([clip]) => commit({ ...doc, theme: { ...doc.theme, videoUrl: clip?.url ?? "", videoPoster: clip?.poster ?? "", videoTrim: clip?.trim } }, "Changed background video")} />
          </>
        )}
        {doc.theme.videoBackground && doc.theme.videoBackground !== "off" && (
          <Field label="Background playback" hint="Use a short, public HTTPS MP4 or WebM. Scroll playback works best with frequent keyframes.">
            <Select value={doc.theme.videoPlayback ?? "scroll"} onChange={(e) =>
              commit({ ...doc, theme: { ...doc.theme, videoPlayback: e.target.value as "scroll" | "loop" } }, "Changed video playback")
            }>
              <option value="scroll">Follow scrolling</option>
              <option value="loop">Muted loop</option>
            </Select>
          </Field>
        )}
        <ImageField label="Profile image" value={p.avatarUrl} backend={backend} onChange={([avatarUrl = ""]) => setProfile({ avatarUrl }, "profile image")} />
      </Group>
      <Group title="Contact and social links" count={p.links.length}>
        {text("Email", p.email, (email) => setProfile({ email }, "email"))}
        <Switch label="Show email to visitors" checked={p.showEmail} onChange={(showEmail) => setProfile({ showEmail }, "email visibility")} />
        {text("Phone", p.phone, (phone) => setProfile({ phone }, "phone"), 60)}
        <Switch label="Show phone to visitors" checked={p.showPhone} onChange={(showPhone) => setProfile({ showPhone }, "phone visibility")} />
        {p.links.map((link) => {
          const set = (patch: Partial<typeof link>) => setProfile({ links: p.links.map((l) => (l.id === link.id ? { ...l, ...patch } : l)) }, `link ${link.id}`);
          return (
            <div key={link.id} className="space-y-2 rounded-control border border-line p-2">
              <Select aria-label="Link type" value={link.kind} onChange={(e) => set({ kind: e.target.value as typeof link.kind })}>
                <option value="github">GitHub</option>
                <option value="linkedin">LinkedIn</option>
                <option value="website">Website</option>
                <option value="twitter">X / Twitter</option>
                <option value="other">Other</option>
              </Select>
              {text("Label", link.label, (label) => set({ label }))}
              <UrlInput label="Address" value={link.url} onCommit={(url) => set({ url })} />
              <Button variant="ghost" size="sm" onClick={() => setProfile({ links: p.links.filter((l) => l.id !== link.id) }, "links")}>
                <Trash2 /> Remove link
              </Button>
            </div>
          );
        })}
        <Button variant="secondary" size="sm" disabled={p.links.length >= 12} onClick={() => setProfile({ links: [...p.links, { id: newId("link"), kind: "github", label: "GitHub", url: "" }] }, "links")}>
          <Plus /> Add link
        </Button>
      </Group>

      {list("projects", "Projects", () => ({ id: newId("proj"), title: "New project", description: "", tech: [], url: "", repoUrl: "", imageUrl: "", source: "manual", githubRepoId: null, isPrivate: false, visible: true }), 40, (i) => i.title, (item, set) => (
        <>
          <Switch label="Show on portfolio" checked={item.visible} onChange={(visible) => set({ visible }, "visible")} />
          {item.isPrivate && <p className="text-sm text-muted">From a private repository. Its code link is never published.</p>}
          {text("Title", item.title, (title) => set({ title }, "title"))}
          {area("Description", item.description, (description) => set({ description }, "description"))}
          {joined("Technologies", item.tech, ",", (tech) => set({ tech: tech.slice(0, 20).map((t) => t.slice(0, 60)) }, "tech"))}
          <UrlInput label="Live link" value={item.url} onCommit={(url) => set({ url }, "url")} />
          {!item.isPrivate && <UrlInput label="Code link" value={item.repoUrl} onCommit={(repoUrl) => set({ repoUrl }, "repo")} />}
          <UrlInput video label="Project preview video URL" value={item.previewVideo ?? ""} onCommit={(previewVideo) =>
            set(previewVideo ? { previewVideo, previewPoster: "", previewTrim: undefined, previewCaptions: undefined, previewChapters: undefined } : clipFields(projectClips(item).slice(1)), "previewVideo")} />
          <ModelEditor model={item.model} poster={item.imageUrl} enabled={backend === apiBackend}
            onChange={model => set({ model }, "model")} />
          <VideoEditor clips={projectClips(item)} backend={backend} onChange={(clips) => set(clipFields(clips), "clips")} />
          <details className="border-y border-line py-2">
            <summary className="cursor-pointer font-semibold">Case study</summary>
            <p className="my-2 text-xs text-muted">Fill in any section to create a case study page. Save and open the full preview to read it.</p>
            {(["challenge", "approach", "outcome"] as const).map((key) => (
              <div key={key} className="mb-3">
                {area(key[0]!.toUpperCase() + key.slice(1), item.caseStudy?.[key] ?? "", (text) =>
                  set({ caseStudy: { challenge: "", approach: "", outcome: "", ...item.caseStudy, [key]: text } }, key))}
              </div>
            ))}
          </details>
          <ImageField label="Project thumbnail" value={item.imageUrl} backend={backend} onChange={([url]) => {
            const gallery = [...(item.gallery ?? [])];
            set({ imageUrl: url || gallery.shift() || "", gallery }, "image");
          }} />
          {item.gallery?.map((url, index) => (
            <div key={url} className="flex flex-wrap items-center gap-3 text-sm">
              <img className="size-14 rounded-control object-cover" src={url} alt={`Project image ${index + 2}`} />
              <button type="button" className="underline" onClick={() => {
                const gallery = [...(item.gallery ?? [])];
                gallery.splice(index, 1, item.imageUrl);
                set({ imageUrl: url, gallery }, "image");
              }}>Use as thumbnail</button>
              <button type="button" className="underline" onClick={() =>
                set({ gallery: item.gallery?.filter((_, i) => i !== index) }, "image")
              }>Remove</button>
            </div>
          ))}
          {item.imageUrl && (item.gallery?.length ?? 0) < 5 && (
            <ImageField
              label="Add gallery image"
              value=""
              backend={backend}
              remaining={5 - (item.gallery?.length ?? 0)}
              onChange={(urls) => set({ gallery: [...(item.gallery ?? []), ...urls] }, "image")}
            />
          )}
          <p className="text-xs text-muted">{(item.imageUrl ? 1 : 0) + (item.gallery?.length ?? 0)} of 6 images. PNG, JPEG or WebP, 2 MB each.</p>
        </>
      ))}

      {list("experience", "Experience", () => ({ id: newId("exp"), kind: "work", role: "", organization: "", location: "", start: "", end: "", highlights: [] }), 30, (i) => i.role || i.organization, (item, set) => (
        <>
          <Field label="Type">
            <Select value={item.kind} onChange={(e) => set({ kind: e.target.value as "work" | "internship" }, "kind")}>
              <option value="work">Job</option>
              <option value="internship">Internship</option>
            </Select>
          </Field>
          {text("Role", item.role, (role) => set({ role }, "role"))}
          {text("Organisation", item.organization, (organization) => set({ organization }, "org"))}
          {text("Location", item.location, (location) => set({ location }, "location"))}
          {text("Start", item.start, (start) => set({ start }, "start"), 40)}
          {text("End", item.end, (end) => set({ end }, "end"), 40)}
          {joined("Highlights", item.highlights, "\n", (h) => set({ highlights: h.slice(0, 12).map((x) => x.slice(0, 600)) }, "highlights"))}
        </>
      ))}

      {list("education", "Education", () => ({ id: newId("edu"), institution: "", qualification: "", field: "", start: "", end: "", details: "" }), 15, (i) => i.institution, (item, set) => (
        <>
          {text("Institution", item.institution, (institution) => set({ institution }, "institution"))}
          {text("Qualification", item.qualification, (qualification) => set({ qualification }, "qualification"))}
          {text("Field of study", item.field, (field) => set({ field }, "field"))}
          {text("Start", item.start, (start) => set({ start }, "start"), 40)}
          {text("End", item.end, (end) => set({ end }, "end"), 40)}
          {area("Details", item.details, (details) => set({ details }, "details"), 600)}
        </>
      ))}

      {list("skills", "Skills", () => ({ id: newId("skill"), name: "Skills", items: [] }), 15, (i) => i.name, (item, set) => (
        <>
          {text("Group name", item.name, (name) => set({ name }, "name"))}
          {joined("Skills", item.items, ",", (items) => set({ items: items.slice(0, 60).map((x) => x.slice(0, 60)) }, "items"))}
        </>
      ))}

      {list("certifications", "Certifications", () => ({ id: newId("cert"), name: "", issuer: "", date: "", url: "" }), 30, (i) => i.name, (item, set) => (
        <>
          {text("Name", item.name, (name) => set({ name }, "name"))}
          {text("Issuer", item.issuer, (issuer) => set({ issuer }, "issuer"))}
          {text("Date", item.date, (date) => set({ date }, "date"), 40)}
          <UrlInput label="Credential link" value={item.url} onCommit={(url) => set({ url }, "url")} />
        </>
      ))}

      {list("achievements", "Achievements", () => ({ id: newId("ach"), text: "" }), 30, (i) => i.text.slice(0, 40), (item, set) =>
        area("Achievement", item.text, (value) => set({ text: value }, "text"), 600),
      )}

      {doc.sections.filter((s) => s.type === "custom").map((s) => {
        const set = (patch: Partial<typeof s>, field: string) =>
          commit({ ...doc, sections: doc.sections.map((x) => (x.id === s.id ? { ...x, ...patch } : x)) }, "Edited custom section", `${s.id}:${field}`);
        return (
          <Group key={s.id} title={s.title || "Custom section"}>
            {text("Title", s.title, (title) => set({ title }, "title"))}
            {area("Text", s.body, (body) => set({ body }, "body"))}
          </Group>
        );
      })}
    </div>
  );
}

"use client";

import { FONT_PAIR_LABELS } from "@/components/portfolio/style";
import { TEMPLATES } from "@/components/portfolio/PortfolioView";
import { Button, Field, Select, Switch, Textarea } from "@/components/ui";
import { describeElement, setElementText } from "@/lib/portfolio/elements";
import { ElementStyle, FONT_PAIRS, TEMPLATE_IDS, type PortfolioDoc, type Theme } from "@/lib/portfolio/schema";

export type Commit = (doc: PortfolioDoc, label: string, mergeKey?: string) => void;

/** Colour input with an explicit "use template colour" state. */
function Colour({ label, value, onChange }: { label: string; value: string | null | undefined; onChange: (v: string | null) => void }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        {value ? (
          <button type="button" className="text-muted underline" onClick={() => onChange(null)}>
            Reset
          </button>
        ) : (
          <span className="text-muted">Default</span>
        )}
        <input
          type="color"
          aria-label={label}
          value={value ?? "#888888"}
          onChange={(e) => onChange(e.target.value)}
          className={`h-8 w-10 cursor-pointer rounded-control border border-line bg-surface ${value ? "" : "opacity-40"}`}
        />
      </span>
    </div>
  );
}

export function ThemeControls({ doc, commit }: { doc: PortfolioDoc; commit: Commit }) {
  const theme = doc.theme;
  const set = (patch: Partial<Theme>, label: string) => commit({ ...doc, theme: { ...theme, ...patch } }, label, `theme:${label}`);
  return (
    <div className="space-y-4">
      <Field label="Template" hint="Your content stays the same.">
        <Select value={doc.templateId} onChange={(e) => commit({ ...doc, templateId: e.target.value as PortfolioDoc["templateId"] }, "Changed template")}>
          {TEMPLATE_IDS.map((id) => (
            <option key={id} value={id}>
              {TEMPLATES[id].name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Typography">
        <Select value={theme.fontPair} onChange={(e) => set({ fontPair: e.target.value as Theme["fontPair"] }, "Changed typography")}>
          {FONT_PAIRS.map((id) => (
            <option key={id} value={id}>
              {FONT_PAIR_LABELS[id]}
            </option>
          ))}
        </Select>
      </Field>
      <Colour label="Accent colour" value={theme.accent} onChange={(accent) => set({ accent }, "Changed accent")} />
      <Colour label="Background colour" value={theme.background} onChange={(background) => set({ background }, "Changed background")} />
      <Field label="Spacing">
        <Select value={theme.density} onChange={(e) => set({ density: e.target.value as Theme["density"] }, "Changed spacing")}>
          <option value="compact">Compact</option>
          <option value="normal">Normal</option>
          <option value="airy">Airy</option>
        </Select>
      </Field>
      <Field label="Motion">
        <Select value={theme.motion} onChange={(e) => set({ motion: e.target.value as Theme["motion"] }, "Changed motion")}>
          <option value="none">None</option>
          <option value="subtle">Subtle</option>
          <option value="lively">Lively</option>
        </Select>
      </Field>
      <Switch
        label="Horizontal project showcase"
        checked={theme.horizontalProjects ?? false}
        onChange={(horizontalProjects) => set({ horizontalProjects }, "Toggled horizontal projects")}
      />
      <p className="text-xs text-muted">Show two or more projects side by side. The full preview pins them as you scroll on larger screens. Enable 3D depth for rotating covers.</p>
      <Switch
        label="Cinematic scrolling"
        checked={theme.cinematicScroll ?? false}
        onChange={(cinematicScroll) => set({ cinematicScroll }, "Toggled cinematic scrolling")}
      />
      <p className="text-xs text-muted">Smooth wheel scrolling, layered movement and project reveals. Choose Subtle or Lively motion and open the full preview to try it.</p>
      <Switch
        label="Cursor and magnetic buttons"
        checked={theme.pointerEffects ?? false}
        onChange={(pointerEffects) => set({ pointerEffects }, "Toggled pointer effects")}
      />
      <Switch
        label="Cinematic page transitions"
        checked={theme.pageTransitions ?? false}
        onChange={(pageTransitions) => set({ pageTransitions }, "Toggled page transitions")}
      />
      <p className="text-xs text-muted">Try these in the full preview with motion enabled. Pointer effects require a mouse or trackpad.</p>
      <Switch
        label="Cinematic preloader"
        checked={theme.preloader ?? false}
        onChange={(preloader) => set({ preloader }, "Toggled cinematic preloader")}
      />
      <Switch
        label="Split text reveals"
        checked={theme.splitText ?? false}
        onChange={(splitText) => set({ splitText }, "Toggled split text reveals")}
      />
      <Switch
        label="Interactive background"
        checked={theme.interactiveBackground ?? false}
        onChange={(interactiveBackground) => set({ interactiveBackground }, "Toggled interactive background")}
      />
      <p className="text-xs text-muted">Open the full preview to see your initials, animated name and headline, and lines that follow your pointer or scroll.</p>
      <Switch
        label="WebGL particles"
        checked={theme.particles ?? false}
        onChange={(particles) => set({ particles }, "Toggled particle background")}
      />
      <Switch
        label="Liquid project images"
        checked={theme.liquidImages ?? false}
        onChange={(liquidImages) => set({ liquidImages }, "Toggled liquid images")}
      />
      <Switch
        label="Cursor trail"
        checked={theme.cursorTrail ?? false}
        onChange={(cursorTrail) => set({ cursorTrail }, "Toggled cursor trail")}
      />
      <p className="text-xs text-muted">Move over a project cover to ripple it. Gallery images stay still. Cursor trails appear only with a mouse or trackpad.</p>
      <Field label="Cinematic lighting" hint="Lights the opening section. Choose Lively motion for a slow shift in brightness.">
        <Select value={theme.lighting ?? "off"} onChange={(e) => set({ lighting: e.target.value as Theme["lighting"] }, "Changed cinematic lighting")}>
          <option value="off">Off</option>
          <option value="cinematic">Teal and amber</option>
          <option value="amber">Golden hour</option>
          <option value="moonlight">Moonlight</option>
        </Select>
      </Field>
      <Field label="Backdrop">
        <Select value={theme.backdrop} onChange={(e) => set({ backdrop: e.target.value as Theme["backdrop"] }, "Changed backdrop")}>
          <option value="plain">Plain</option>
          <option value="grid">Grid</option>
          <option value="grain">Dot grain</option>
        </Select>
      </Field>
      <Switch
        label="3D depth effects"
        checked={theme.depth3d ?? false}
        onChange={(depth3d) => set({ depth3d }, "Toggled 3D depth")}
      />
      <p className="text-xs text-muted">Tilt project covers and portraits in the live preview. Night Signal, Field Journal, Title Sequence and Daylight Studio also gain unique 3D artwork. Set motion to Subtle or Lively for movement.</p>
      <Switch
        label="Live 3D (Interactive 3D template)"
        checked={theme.scene3d}
        onChange={(scene3d) => set({ scene3d }, "Toggled 3D scene")}
      />
    </div>
  );
}

const OPTIONS: { key: keyof ElementStyle; label: string; values: [string, ElementStyle[keyof ElementStyle]][] }[] = [
  { key: "weight", label: "Weight", values: [["Light", 300], ["Regular", 400], ["Medium", 500], ["Semibold", 600], ["Bold", 700], ["Heavy", 800]] },
  { key: "font", label: "Typeface", values: [["Display", "display"], ["Body", "body"], ["Serif", "serif"], ["Mono", "mono"]] },
  { key: "align", label: "Alignment", values: [["Left", "left"], ["Centre", "center"], ["Right", "right"]] },
  { key: "variant", label: "Surface", values: [["Minimal", "minimal"], ["Outlined", "outlined"], ["Raised", "raised"], ["Filled", "filled"]] },
  { key: "corners", label: "Corners", values: [["Square", "square"], ["Soft", "soft"], ["Round", "round"]] },
  { key: "padding", label: "Padding", values: [["Compact", "compact"], ["Normal", "normal"], ["Roomy", "roomy"]] },
  { key: "columns", label: "Columns", values: [["1", 1], ["2", 2], ["3", 3]] },
  { key: "width", label: "Width", values: [["Narrow", "narrow"], ["Normal", "normal"], ["Wide", "wide"]] },
  { key: "animation", label: "Animation", values: [["None", "none"], ["Fade in", "fade"], ["Rise in", "rise"], ["Lift on hover", "lift"]] },
];

/** Manual settings for the selected element: the same properties the AI may set. */
export function ComponentSettings({ doc, selected, commit }: { doc: PortfolioDoc; selected: string; commit: Commit }) {
  const info = describeElement(doc, selected);
  if (!info) return null;
  const style = doc.styles[selected] ?? {};
  const set = (patch: Record<string, unknown>) => {
    const merged: Record<string, unknown> = { ...style, ...patch };
    for (const key of Object.keys(merged)) if (merged[key] === undefined || merged[key] === null) delete merged[key];
    const parsed = ElementStyle.safeParse(merged);
    if (parsed.success) {
      commit({ ...doc, styles: { ...doc.styles, [selected]: parsed.data } }, `Styled ${info.label}`, `style:${selected}`);
    }
  };
  // Column layout only means something for groups.
  const options = OPTIONS.filter((o) => o.key !== "columns" || info.type === "section" || info.type === "page");

  return (
    <div className="space-y-3">
      <h3 className="font-display text-base font-semibold">{info.label}</h3>
      {info.text !== null && (
        <Field label="Text">
          <Textarea
            id="element-text"
            value={info.text}
            maxLength={selected.endsWith(".body") || selected.endsWith(".description") ? 4000 : 200}
            onChange={(e) => {
              const next = setElementText(doc, selected, e.target.value);
              if (next) commit(next, `Edited ${info.label}`, `text:${selected}`);
            }}
          />
        </Field>
      )}
      <Field label={`Size: ${Math.round((style.fontScale ?? 1) * 100)}%`}>
        <input
          type="range"
          min={0.6}
          max={1.8}
          step={0.05}
          value={style.fontScale ?? 1}
          onChange={(e) => set({ fontScale: Number(e.target.value) })}
          className="w-full accent-cobalt"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {options.map((option) => (
          <Field key={option.key} label={option.label}>
            <Select
              value={String(style[option.key] ?? "")}
              onChange={(e) => set({ [option.key]: option.values.find(([, v]) => String(v) === e.target.value)?.[1] })}
            >
              <option value="">Default</option>
              {option.values.map(([label, value]) => (
                <option key={String(value)} value={String(value)}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        ))}
      </div>
      <Colour label="Text colour" value={style.textColor} onChange={(v) => set({ textColor: v })} />
      <Colour label="Background" value={style.background} onChange={(v) => set({ background: v })} />
      <Button
        variant="secondary"
        size="sm"
        disabled={!doc.styles[selected]}
        onClick={() => {
          const styles = { ...doc.styles };
          delete styles[selected];
          commit({ ...doc, styles }, `Reset ${info.label}`);
        }}
      >
        Reset this element
      </Button>
    </div>
  );
}

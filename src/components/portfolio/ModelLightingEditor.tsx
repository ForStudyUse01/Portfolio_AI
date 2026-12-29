import { DEFAULT_MODEL_LIGHT, type ModelLighting } from "@/lib/portfolio/model-presentation";

const PRESETS: { name: string; lighting: ModelLighting }[] = [
  { name: "Studio", lighting: DEFAULT_MODEL_LIGHT },
  { name: "Warm", lighting: { color: "#ffb46e", background: "#392824", key: 3.7, fill: 1.2, ambient: 1.4 } },
  { name: "Cool", lighting: { color: "#b2d8ff", background: "#172839", key: 3.2, fill: 2.9, ambient: 1.5 } },
];

export function ModelLightingEditor({ value, onChange }: { value: ModelLighting; onChange: (value: ModelLighting) => void }) {
  return (
    <details className="pf-model-lighting">
      <summary>Custom lighting</summary>
      <div className="pf-model-tools" role="group" aria-label="Lighting presets">
        {PRESETS.map(preset => <button type="button" key={preset.name} onClick={() => onChange(preset.lighting)}>{preset.name}</button>)}
      </div>
      <div className="pf-model-fields">
        <label>Key light color<input type="color" value={value.color} onChange={e => onChange({ ...value, color: e.target.value })} /></label>
        <label>Background color<input type="color" value={value.background} onChange={e => onChange({ ...value, background: e.target.value })} /></label>
        {([["key", "Key light", 6], ["fill", "Fill light", 5], ["ambient", "Ambient light", 4]] as const).map(([key, label, max]) => (
          <label key={key}>{label} <output>{value[key]}</output>
            <input type="range" min="0" max={max} step=".1" value={value[key]} aria-label={label}
              onChange={e => onChange({ ...value, [key]: Number(e.target.value) })} />
          </label>
        ))}
      </div>
    </details>
  );
}

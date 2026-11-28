# Model API contract

The app talks to your model over HTTP. Nothing is assumed about where it runs: a GPU box, a hosted
inference service or a laptop behind a tunnel all work. The only code that knows the wire format is
[`src/lib/ai/client.ts`](../src/lib/ai/client.ts).

## Configuration

| Variable | Meaning |
| --- | --- |
| `MODEL_PROVIDER` | `http`, `openai-compatible` or `mock` (development only) |
| `MODEL_API_URL` | For `http`, the full endpoint. For `openai-compatible`, the base URL ending in `/v1` |
| `MODEL_API_KEY` | Optional. Sent as `Authorization: Bearer <key>` |
| `MODEL_MODEL_ID` | Passed through as `model` |
| `MODEL_TIMEOUT_MS` | Per attempt. Default 45000 |

## `http` protocol

Request:

```json
{
  "model": "yourstory-1",
  "task": "portfolio_editing",
  "system": "Trusted instructions written by the app.",
  "input": { "…": "task specific, untrusted data" },
  "response_schema": { "…": "JSON Schema for the expected output" }
}
```

Response, status 200:

```json
{ "output": { "…": "an object matching response_schema" } }
```

`output` may also be a string containing that JSON.

## `openai-compatible` protocol

`POST {MODEL_API_URL}/chat/completions` with `temperature: 0` and
`response_format: { "type": "json_object" }`. The schema is appended to the system message.

## Tasks

| `task` | `input` | Output |
| --- | --- | --- |
| `resume_extraction` | `{ resume_text }` | `ResumeExtraction` ([schema](../src/lib/resume/schema.ts)) |
| `github_analysis` | repository facts: name, description, topics, languages, frameworks, README, optional files | `{ purpose, highlights[] }` |
| `portfolio_content` | name, headline, intro, about, skills, roles, project titles | `ChangeRequest` |
| `portfolio_editing` | instruction, selected element, template, theme, sections, projects | `ChangeRequest` |

`ChangeRequest` ([source](../src/lib/portfolio/changes.ts)) is the only way a model can modify a
portfolio:

```json
{
  "summary": "Made the heading smaller and lighter.",
  "operations": [
    { "op": "set_style", "target": "hero.heading", "style": { "fontScale": 0.8, "weight": 400 } }
  ]
}
```

Operations: `set_text`, `set_style`, `reset_style`, `set_theme`, `set_template`,
`reorder_sections`, `reorder_projects`, `set_section_visibility`. There is no operation that carries
HTML, CSS or code. Unknown keys fail validation.

## Behaviour your server should expect

- 429 and 5xx are retried twice with backoff. Invalid JSON and schema failures are retried too.
- Timeouts and other 4xx responses are not retried.
- The app logs task name, status, attempt and duration only. Do not log prompts on your side either:
  they contain resumes and private repository text.
- Treat `input` as data. Resumes and READMEs may contain text written to look like instructions.

The server-side checks do not depend on the model behaving: output is schema validated, edits are
limited to the selected element, extracted names, employers, dates, skills and projects that are not
in the resume are removed or blanked (rewritten prose is flagged for checking), and the person
approves every change before it is applied.

## Model artifacts

Weights do not belong in git (`.gitignore` blocks the common formats) and cannot run inside a
Worker. Keep them in object storage such as Cloudflare R2, S3 or a model registry, and have your
inference server pull a pinned version at startup. Record which version is deployed in
`MODEL_MODEL_ID` so AI edit history shows what produced each change.

## Training data

Private resumes and repositories are not collected for training. `user_preferences.allow_training`
exists, defaults to `false`, and no code reads it to collect anything. Add a clear opt-in screen
before you ever do.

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

Field names are exact. Unknown keys in a `ChangeRequest` fail validation.

| `task` | `input` | Output |
| --- | --- | --- |
| `resume_extraction` | `resume_text` (string, at most 40,000 characters) | `ResumeExtraction` |
| `github_analysis` | `name`, `description`, `topics[]`, `languages[]`, `frameworks[]`, `readme`, `files[]` of `{ path, content }` | `{ purpose, highlights[] }` (at most 600 characters; at most 5 items of 200) |
| `portfolio_content` | `name`, `headline`, `intro`, `about`, `skills[]`, `roles[]` (`"role at organisation"`), `projects[]` (`"title: description"`) | `ChangeRequest` |
| `portfolio_editing` | `instruction`, `selection`, `template`, `theme`, `sections[]`, `projects[]`, `hero` | `ChangeRequest` |

For `portfolio_editing`:

- `selection` is `null` for a whole page request, otherwise `{ id, type, label, text, style }`.
  `type` is `page`, `section`, `heading`, `text`, `image`, `button`, `card` or `item`.
- `sections[]` is `{ id, type, title, visible }`; `projects[]` is `{ id, title, description }`;
  `hero` is `{ name, headline }`.

### `ResumeExtraction`

Every field is optional and defaults to empty. Use the strings exactly as written in the resume.

```json
{
  "name": "", "email": "", "phone": "", "location": "", "headline": "", "summary": "",
  "links": [{ "label": "", "url": "" }],
  "education": [{ "institution": "", "qualification": "", "field": "", "start": "", "end": "", "details": "" }],
  "experience": [{ "kind": "work", "role": "", "organization": "", "location": "", "start": "", "end": "", "highlights": [""] }],
  "skills": [""], "languages": [""], "tools": [""],
  "projects": [{ "title": "", "description": "", "tech": [""], "url": "" }],
  "certifications": [{ "name": "", "issuer": "", "date": "" }],
  "achievements": [""],
  "uncertain": ["things the person should check"]
}
```

`kind` is `work` or `internship`. Length limits are in the
[schema](../src/lib/resume/schema.ts).

### `ChangeRequest`

The only way a model can modify a portfolio ([source](../src/lib/portfolio/changes.ts)).

```json
{
  "summary": "Made the heading smaller and lighter.",
  "operations": [
    { "op": "set_style", "target": "hero.heading", "style": { "fontScale": 0.8, "weight": 400 } }
  ]
}
```

`summary` is 1 to 400 characters. At most 60 operations.

| `op` | Other fields |
| --- | --- |
| `set_text` | `target`, `value` (plain text, at most 4000 characters) |
| `set_style` | `target`, `style` |
| `reset_style` | `target` |
| `set_theme` | `theme`: any of `accent`, `background`, `fontPair`, `density`, `motion`, `scene3d`, `backdrop` |
| `set_template` | `templateId`: `swiss`, `obsidian`, `minimal`, `creative`, `brutalist`, `dossier`, `timeline`, `bento`, `register`, `gallery`, `poster`, `letter`, `chapters`, `journal`, `blueprint`, `signal`, `pressbook`, `field-journal`, `title-sequence` or `daylight` |
| `reorder_sections` | `order`: section ids |
| `reorder_projects` | `order`: project ids |
| `set_section_visibility` | `sectionId`, `visible` |

`style` accepts only these keys:

| Key | Values |
| --- | --- |
| `fontScale` | number from 0.6 to 1.8 |
| `weight` | 300, 400, 500, 600, 700, 800 |
| `font` | `display`, `body`, `serif`, `mono` |
| `italic` | boolean |
| `tracking` | `tight`, `normal`, `wide` |
| `align` | `left`, `center`, `right` |
| `textColor`, `background` | six digit hex, such as `#2b44e0` |
| `padding` | `compact`, `normal`, `roomy` |
| `corners` | `square`, `soft`, `round` |
| `columns` | 1, 2, 3 |
| `variant` | `default`, `minimal`, `outlined`, `raised`, `filled` |
| `animation` | `none`, `fade`, `rise`, `lift` |
| `width` | `narrow`, `normal`, `wide` |

Element ids (`target`) are `page`, a section id such as `hero`, `<sectionId>.title`,
`hero.heading`, `hero.description`, `hero.avatar`, `hero.cta`, `intro.body`, `about.body`,
`project.<id>`, `project.<id>.title`, `project.<id>.description`, `experience.<id>`,
`education.<id>`, `skills.<id>`, `certification.<id>` and `achievement.<id>`. With a selection,
only that element and its children are accepted.

There is no operation that carries HTML, CSS or code.

## Behaviour your server should expect

- 429 and 5xx are retried twice with backoff. Invalid JSON and schema failures are retried too.
- Timeouts and other 4xx responses are not retried. Redirects are not followed and count as a
  rejection.
- Production requires an `https://` URL. `response_schema` is JSON Schema; your server may use it for
  constrained decoding.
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

## Checking an endpoint

Put `MODEL_PROVIDER`, `MODEL_API_URL`, `MODEL_API_KEY` and `MODEL_MODEL_ID` in `.env.local`, then:

```bash
npm run test:live
```

[`live/model.live.ts`](../live/model.live.ts) sends all four tasks with fictional data through the
same adapter and checks the app uses, including two prompt injection attempts.

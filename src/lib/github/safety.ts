/** What repository content may be read, and what is scrubbed from it. */

const DENIED_PATH = [
  /(^|\/)\.env(\.|$)/i,
  /(^|\/)\.(npmrc|pypirc|netrc|htpasswd|dockercfg)$/i,
  /(^|\/)(id_rsa|id_dsa|id_ecdsa|id_ed25519)/i,
  /\.(pem|key|p12|pfx|keystore|jks|crt|cer|der|gpg|asc|kdbx|tfstate|tfvars)(\.|$)/i,
  /(^|\/)[^/]*(secret|credential|passwd|password|private[-_]?key|service[-_]?account|apikey|api[-_]key|token)[^/]*$/i,
  /(^|\/)(\.aws|\.ssh|\.gnupg|\.kube)\//i,
  /(^|\/)(node_modules|vendor|dist|build|\.next|target|__pycache__)\//i,
];

export const isSensitivePath = (path: string) => DENIED_PATH.some((p) => p.test(path));

const SECRET_PATTERNS: RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bsk-[A-Za-z0-9_-]{20,}\b/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAIza[0-9A-Za-z_-]{35}\b/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /\b(postgres|postgresql|mysql|mongodb(\+srv)?|redis|amqp):\/\/[^\s:@/]+:[^\s@/]+@[^\s"'`]+/g,
];

const ASSIGNMENT =
  /((?:api[_-]?key|secret|token|passwd|password|client[_-]?secret|access[_-]?key)["']?\s*[:=]\s*)(["'`]?)[^\s"'`,;]{6,}\2/gi;

export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) out = out.replace(pattern, "[redacted]");
  return out.replace(ASSIGNMENT, "$1[redacted]");
}

export const MANIFESTS = [
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "go.mod",
  "Cargo.toml",
  "pom.xml",
  "build.gradle",
  "Gemfile",
  "composer.json",
  "pubspec.yaml",
];

const SOURCE = /\.(ts|tsx|js|jsx|py|go|rs|java|kt|rb|php|cs|swift|dart|c|cpp|h)$/i;

/** For optional deep analysis: a handful of small, likely-central source files. */
export function pickSourceFiles(tree: { path: string; type: string; size?: number }[], max = 5): string[] {
  const score = (path: string) =>
    (/(^|\/)(main|index|app|server|lib)\.[a-z]+$/i.test(path) ? 0 : 2) +
    (/^(src|app|lib|cmd)\//.test(path) ? 0 : 1) +
    path.split("/").length * 0.1;
  return tree
    .filter((f) => f.type === "blob" && SOURCE.test(f.path) && !isSensitivePath(f.path))
    .filter((f) => !/(test|spec|\.min\.|\.d\.ts|config)/i.test(f.path) && (f.size ?? 0) > 200 && (f.size ?? 0) < 20_000)
    .sort((a, b) => score(a.path) - score(b.path))
    .slice(0, max)
    .map((f) => f.path);
}

const FRAMEWORKS: [RegExp, string][] = [
  [/"next"\s*:/, "Next.js"],
  [/"react-native"\s*:/, "React Native"],
  [/"react"\s*:/, "React"],
  [/"vue"\s*:/, "Vue"],
  [/"svelte"\s*:/, "Svelte"],
  [/"@angular\/core"\s*:/, "Angular"],
  [/"express"\s*:/, "Express"],
  [/"@nestjs\/core"\s*:/, "NestJS"],
  [/"tailwindcss"\s*:/, "Tailwind CSS"],
  [/"three"\s*:/, "Three.js"],
  [/\bdjango\b/i, "Django"],
  [/\bflask\b/i, "Flask"],
  [/\bfastapi\b/i, "FastAPI"],
  [/\b(torch|pytorch)\b/i, "PyTorch"],
  [/\btensorflow\b/i, "TensorFlow"],
  [/\bscikit-learn\b/i, "scikit-learn"],
  [/\bpandas\b/i, "pandas"],
  [/github\.com\/gin-gonic\/gin/, "Gin"],
  [/\bspring-boot\b/i, "Spring Boot"],
  [/\brails\b/i, "Ruby on Rails"],
  [/\blaravel\b/i, "Laravel"],
  [/\b(actix-web|axum)\b/, "Rust web"],
  [/\bflutter\b/i, "Flutter"],
];

export function detectFrameworks(manifests: { content: string }[]): string[] {
  const all = manifests.map((m) => m.content).join("\n");
  return FRAMEWORKS.filter(([pattern]) => pattern.test(all)).map(([, name]) => name);
}

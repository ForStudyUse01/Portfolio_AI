/**
 * How repositories are ranked. Every point is explained to the user in the
 * dashboard. Stars are deliberately not an input.
 */
export interface RankingInput {
  readmeLength: number;
  description: string;
  isFork: boolean;
  isArchived: boolean;
  hasTests: boolean;
  hasCi: boolean;
  hasLicense: boolean;
  hasManifest: boolean;
  languageCount: number;
  commits90d: number;
  pushedAt: string | null;
  userPinned: boolean;
}

export interface Signal {
  label: string;
  points: number;
}

export function scoreRepository(repo: RankingInput, now = Date.now()): { score: number; signals: Signal[] } {
  const signals: Signal[] = [];
  const add = (condition: boolean, label: string, points: number) => {
    if (condition) signals.push({ label, points });
  };

  // ── TUNE ME ─────────────────────────────────────────────────────────────
  // These weights decide which projects get suggested first. They are product
  // taste, not fact: change them to match what you think a recruiter should see.
  // Keep each signal's label readable, because users see it.
  add(repo.userPinned, "You pinned it", 40);
  add(repo.readmeLength >= 1500, "Thorough README", 20);
  add(repo.readmeLength >= 300 && repo.readmeLength < 1500, "Has a README", 10);
  add(!repo.isFork, "Your own work, not a fork", 20);
  add(repo.hasTests, "Includes tests", 10);
  add(repo.hasCi, "Automated checks", 5);
  add(repo.hasManifest, "Set up as a real project", 5);
  add(repo.hasLicense, "Licensed", 3);
  add(!!repo.description.trim(), "Has a description", 5);
  add(repo.commits90d >= 10, "Active in the last 90 days", 10);
  add(repo.commits90d > 0 && repo.commits90d < 10, "Some recent activity", 5);
  add(!!repo.pushedAt && now - Date.parse(repo.pushedAt) < 365 * 86_400_000, "Updated this year", 5);
  add(repo.isArchived, "Archived", -10);
  // ────────────────────────────────────────────────────────────────────────

  const score = Math.max(0, signals.reduce((sum, s) => sum + s.points, 0));
  return { score, signals };
}

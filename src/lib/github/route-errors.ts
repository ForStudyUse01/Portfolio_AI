import { ApiError } from "@/lib/api";
import { GitHubError } from "./app";

export async function callGitHub<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof GitHubError) {
      // 401 would read as "your app session expired", so map it to 409.
      throw new ApiError(error.status === 401 ? 409 : error.status, error.message, "github");
    }
    throw error;
  }
}

import { ApiError } from "@/lib/api";
import { AiError } from "./client";

/** Converts model failures into honest HTTP errors. */
export async function callAI<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AiError) {
      throw new ApiError(error.code === "not_configured" ? 503 : 502, error.message, `ai_${error.code}`);
    }
    throw error;
  }
}

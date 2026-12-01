import { postJson } from "../../../shared/api";

export async function startCheck(): Promise<void> {
  const response = await postJson("/api/runs");
  if (!response.ok && response.status !== 409) {
    throw new Error("Не удалось запустить");
  }
}

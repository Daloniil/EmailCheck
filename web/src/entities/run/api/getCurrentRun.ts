import { getJson } from "../../../shared/api";
import type { CurrentRun } from "../model/types";

export function getCurrentRun(): Promise<CurrentRun> {
  return getJson<CurrentRun>("/api/runs/current");
}

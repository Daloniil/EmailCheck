import { getJson } from "../../../shared/api";
import type { ServiceStatus } from "../model/types";

export function getServiceStatus(): Promise<ServiceStatus> {
  return getJson<ServiceStatus>("/api/health");
}

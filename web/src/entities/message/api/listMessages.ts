import { getJson } from "../../../shared/api";
import type { MailMessage } from "../model/types";

export function listMessages(): Promise<{ messages: MailMessage[] }> {
  return getJson<{ messages: MailMessage[] }>("/api/messages");
}

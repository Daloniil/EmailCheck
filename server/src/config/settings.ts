import { config as loadEnv } from "dotenv";
import path from "node:path";

const root = path.resolve(__dirname, "../../..");
loadEnv({ path: path.join(root, ".env") });

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`В .env нет ${name}`);
  }
  return value;
}

export type Account = {
  user: string;
  password: string;
  host: string;
  spamFallback: string;
};

function mailbox(userName: string, passwordName: string, host: string, spamFallback: string): Account | null {
  const user = process.env[userName]?.trim();
  const password = process.env[passwordName]?.replace(/\s+/g, "");
  if (!user || !password) return null;
  return { user, password, host, spamFallback };
}

const accounts = [
  mailbox("GMAIL_1_USER", "GMAIL_1_APP_PASSWORD", "imap.gmail.com", "[Gmail]/Spam"),
  mailbox("GMAIL_2_USER", "GMAIL_2_APP_PASSWORD", "imap.gmail.com", "[Gmail]/Spam"),
  mailbox("YAHOO_USER", "YAHOO_APP_PASSWORD", "imap.mail.yahoo.com", "Bulk Mail"),
].filter((item): item is Account => item !== null);

if (accounts.length === 0) {
  throw new Error("В .env нет ни одного ящика");
}

export const settings = {
  port: 8787,
  databaseUrl: required("DATABASE_URL"),
  agentBaseUrl: (process.env.AGENT_BASE_URL || "http://127.0.0.1:8090").replace(/\/$/, ""),
  telegramToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || "",
  telegramChatId: process.env.TELEGRAM_CHAT_ID?.trim() || "",
  accounts,
};

export function mailUrl(account: string, threadId: string | null, messageId: string | null): string | null {
  if (isYahoo(account)) return yahooUrl(messageId);
  return gmailUrl(account, threadId, messageId);
}

function isYahoo(account: string): boolean {
  return /@(yahoo|ymail|rocketmail)\./i.test(account);
}

function yahooUrl(messageId: string | null): string | null {
  const id = normalizeMessageId(messageId);
  if (!id) return "https://mail.yahoo.com/";
  return `https://mail.yahoo.com/d/search/keyword=${encodeURIComponent(`rfc822msgid:${id}`)}`;
}

function gmailUrl(account: string, threadId: string | null, messageId: string | null): string | null {
  const user = encodeURIComponent(account);
  const thread = threadHex(threadId);
  if (thread) {
    return `https://mail.google.com/mail/?authuser=${user}#all/${thread}`;
  }
  const id = normalizeMessageId(messageId);
  if (!id) return null;
  return `https://mail.google.com/mail/?authuser=${user}#search/rfc822msgid:${encodeURIComponent(id)}`;
}

function threadHex(threadId: string | null): string | null {
  if (!threadId) return null;
  const value = threadId.trim();
  if (/^\d+$/.test(value)) {
    try {
      return BigInt(value).toString(16);
    } catch {
      return null;
    }
  }
  if (/^[0-9a-f]+$/i.test(value)) return value.toLowerCase();
  return null;
}

function normalizeMessageId(messageId: string | null): string | null {
  if (!messageId) return null;
  const id = messageId.trim().replace(/^<|>$/g, "");
  return id || null;
}

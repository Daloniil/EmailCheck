export type MailFolder = "INBOX" | "SPAM";

export type IncomingMail = {
  account: string;
  folder: MailFolder;
  uid: number;
  threadId: string | null;
  messageId: string | null;
  fromName: string | null;
  fromAddress: string | null;
  subject: string | null;
  receivedAt: Date | null;
  body: string;
};

export type MailBatch = {
  messages: IncomingMail[];
  duplicates: number;
  warnings: string[];
};

---
name: send-email
kind: recipe
summary: "Send email behind one interface (Nodemailer drivers: smtp, gmail, sendgrid; Ethereal for dev). Hint: @hyoretsu/providers/mail already implements it; reuse it."
use_when: Send email (with attachments and reply-to) with the driver chosen by env and Ethereal in dev. Hint: use the existing @hyoretsu/providers/mail.
tags: [mail, email, nodemailer, sendgrid, gmail, ethereal, smtp, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/providers
---
- `mailProviders` / `MailProvidersEnum` (`ethereal`, `gmail`, `nodemailer`, `sendgrid`); `MAIL_DRIVER` selects. The class has a constructor; send with `SendMailDTO`.
- Env per driver: gmail/nodemailer `MAIL_USER`, `MAIL_PASS` (+ `MAIL_HOST`, `MAIL_PORT` for nodemailer); sendgrid `SENDGRID_API_KEY`.
- Optional peers: `nodemailer`, `nodemailer-sendgrid`. sim-delivery depends on `nodemailer`, `nodemailer-sendgrid` and `@react-email/components` for templates.
Another project uses plain Nodemailer with `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS` and sets `secure` when the port is 465.

## Example

```ts
import nodemailer from "nodemailer";
import nodemailerSendgrid from "nodemailer-sendgrid";

const transports = {
	gmail: { service: "gmail", auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS } },
	nodemailer: {
		host: process.env.MAIL_HOST,
		port: Number(process.env.MAIL_PORT),
		secure: true,
		auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
	},
	sendgrid: nodemailerSendgrid({ apiKey: process.env.SENDGRID_API_KEY as string }),
};

const client = nodemailer.createTransport(transports[process.env.MAIL_DRIVER as keyof typeof transports]);

export async function sendMail(data: { to: string; from?: string; subject: string; body: string; replyTo?: string[] }) {
	await client.sendMail({
		from: data.from,
		to: data.to,
		replyTo: data.replyTo,
		subject: data.subject,
		html: data.body,
	});
}
```
For local dev use `nodemailer.createTestAccount()` (Ethereal) and print `nodemailer.getTestMessageUrl(info)`.

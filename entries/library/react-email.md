---
name: react-email
kind: library
summary: React Email components for building HTML emails in React.
use_when: Write transactional email templates as React components and render them to HTML for sending.
tags: [email, template, react-email, html, mail, transactional]
status: seen-in-use
checked: 2026-12-01
source: https://react.email
---
Render `@react-email/components` templates to HTML and send them with [[send-transactional-email]]. Pattern: an abstract `BaseEmail` with `subject`, `text`, optional async `html`, a `from` built from `MAIL_FROM`/`MAIL_USER`, and an injectable transport so tests need no SMTP.

## Example

```ts
import { Body, Container, Html, Link, Text } from "@react-email/components";
import { render } from "@react-email/render";
import { createElement } from "react";

function ResetPassword({ name, url }: { name: string; url: string }) {
	return createElement(Html, null, createElement(Body, null, createElement(Container, null,
		createElement(Text, null, `Hi ${name}, reset your password:`),
		createElement(Link, { href: url }, "Reset password"),
	)));
}

interface Transport {
	sendMail(message: { from: string; html?: string; subject: string; text: string; to: string }): Promise<unknown>;
}

export abstract class BaseEmail {
	protected constructor(protected readonly to: string, protected readonly transport: Transport) {}
	protected abstract get subject(): string;
	protected abstract get text(): string;
	protected get html(): Promise<string> | undefined { return undefined; }

	async send() {
		await this.transport.sendMail({
			from: process.env.MAIL_FROM ?? process.env.MAIL_USER!,
			html: await this.html,
			subject: this.subject,
			text: this.text,
			to: this.to,
		});
	}
}

export class ResetPasswordEmail extends BaseEmail {
	constructor(private readonly data: { name: string; to: string; url: string }, transport: Transport) {
		super(data.to, transport);
	}
	protected get subject() { return "Reset your password"; }
	protected get text() { return `Reset your password: ${this.data.url}`; }
	protected get html() { return render(ResetPassword(this.data)); }
}
```

---
name: twilio-sms-fetch
kind: api
summary: Twilio SMS with a single REST call, no SDK, behind a swappable OTP provider.
use_when: Send an SMS or OTP with a dev-friendly console driver.
tags: [twilio, sms, otp, provider, fetch, verificacao]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `POST https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json`, Basic auth, form body (`Body`, `From`, `To`). Env `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`. No SDK needed for one endpoint.
- `PhoneOtpProvider` is an abstract class with Twilio, WhatsApp via WAHA ([[waha-whatsapp]]), console and disabled implementations; pick by env.

## Example

```ts
export abstract class PhoneOtpProvider {
	abstract sendCode(phoneNumber: string, code: string): Promise<void>;
}

export class TwilioPhoneOtpProvider extends PhoneOtpProvider {
	async sendCode(phoneNumber: string, code: string): Promise<void> {
		const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM_NUMBER: from } = process.env;

		const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
			body: new URLSearchParams({ Body: `Your access code: ${code}`, From: from!, To: phoneNumber }),
			headers: {
				Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
				"Content-Type": "application/x-www-form-urlencoded",
			},
			method: "POST",
		});

		if (!response.ok) {
			throw new Error(`Twilio SMS failed: ${response.status} ${await response.text()}`);
		}
	}
}

export class ConsolePhoneOtpProvider extends PhoneOtpProvider {
	async sendCode(phoneNumber: string, code: string) {
		console.log(`[otp] ${phoneNumber}: ${code}`);
	}
}

export const phoneOtpProviders = { console: ConsolePhoneOtpProvider, twilio: TwilioPhoneOtpProvider };
```

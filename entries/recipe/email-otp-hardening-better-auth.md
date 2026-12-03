---
name: email-otp-hardening-better-auth
kind: recipe
summary: Better Auth email-OTP configured hashed, short-lived and limited, with unwanted plugin routes disabled.
use_when: Email verification and reset codes without enabling extra plugin endpoints.
tags: [otp, better-auth, 2fa, codigo-por-email, hardening, seguranca]
status: seen-in-use
checked: 2026-12-01
source: https://better-auth.com/docs/plugins/email-otp
---
- `storeOTP: "hashed"`, 6 digits, 3 attempts, 10-minute expiry, `disableSignUp`; an explicit `disabledOtpPaths` list blocks routes the app does not offer (passwordless sign-in, email change, plugin forget-password): pass it to Better Auth's `disabledPaths` option. The pinned library version was patched with `bun patches`. See [[better-auth]].

## Example

```ts
import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";

export const OTP_EXPIRES_IN_SECONDS = 60 * 10;

// Plugin routes the app does not offer.
export const disabledOtpPaths = [
	"/sign-in/email-otp",
	"/email-otp/request-email-change",
	"/email-otp/change-email",
	"/forget-password/email-otp",
];

declare function sendCodeEmail(to: string, code: string, kind: "verify" | "reset"): Promise<void>;

export const otpPlugin = emailOTP({
	allowedAttempts: 3,
	disableSignUp: true,
	expiresIn: OTP_EXPIRES_IN_SECONDS,
	otpLength: 6,
	storeOTP: "hashed",
	sendVerificationOTP: async ({ email, otp, type }) => {
		if (type === "email-verification") await sendCodeEmail(email, otp, "verify");
		else if (type === "forget-password") await sendCodeEmail(email, otp, "reset");
	},
});

export const auth = betterAuth({
	plugins: [otpPlugin],
	disabledPaths: disabledOtpPaths,
});
```

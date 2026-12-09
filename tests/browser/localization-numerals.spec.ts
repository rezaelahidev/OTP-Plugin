import { expect, test } from '@playwright/test';
import path from 'node:path';

const authenticationScript = path.resolve(
	process.cwd(),
	'assets/js/authentication-form.js'
);

test( 'formats the resend countdown with the active Persian locale without changing phone payloads', async ( {
	page,
} ) => {
	await page.addInitScript( () => {
		document.addEventListener(
			'DOMContentLoaded',
			() => {
				document.documentElement.lang = 'fa-IR';
			},
			{ once: true }
		);
		const browserWindow = window as Window & {
			wp?: { i18n?: { __( message: string ): string } };
			melipayamakOtpAuth?: Record< string, string >;
		};
		browserWindow.wp = {
			i18n: { __( message: string ) { return message; } },
		};
		browserWindow.melipayamakOtpAuth = {
			resend_in: 'ارسال مجدد در',
			seconds: 'ثانیه',
		};
	} );

	let requestPayload: Record< string, unknown > | undefined;
	await page.route( 'http://127.0.0.1/', ( route ) =>
		route.fulfill( {
			status: 200,
			contentType: 'text/html',
			body: `
				<div id="otp-auth" class="mp-otp-auth" dir="rtl" data-rest-base="http://127.0.0.1/wp-json/melipayamak-otp/v1">
					<form method="post" data-otp-auth-form data-purpose="login" data-mode="otp">
						<label for="otp-phone">Phone</label>
						<input id="otp-phone" name="phone" required>
						<input type="hidden" name="challenge_id" value="">
						<div data-otp-step hidden>
							<label for="otp-code">Verification code</label>
						<input id="otp-code" name="code">
						</div>
						<div data-auth-message role="status" aria-live="polite"></div>
						<button type="submit" class="mp-otp-auth__submit">Continue</button>
						<button type="button" data-auth-resend hidden disabled>Resend code</button>
					</form>
				</div>
			`,
		} )
	);
	await page.route( '**/auth/otp/request', async ( route ) => {
		requestPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'localized-countdown',
				expires_in: 300,
				resend_after: 30,
			} ),
		} );
	} );

	await page.goto( 'http://127.0.0.1/' );
	await page.addScriptTag( { path: authenticationScript } );
	await page.getByLabel( 'Phone' ).fill( '09123456789' );
	await page.getByRole( 'button', { name: 'Continue' } ).click();

	const resend = page.locator( '[data-auth-resend]' );
	await expect( resend ).toBeVisible();
	await expect( resend ).toContainText( 'ارسال مجدد در ۳۰ ثانیه' );
	expect( requestPayload ).toEqual( {
		phone: '09123456789',
		purpose: 'login',
	} );
} );

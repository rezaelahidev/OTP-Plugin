import { expect, test } from '@playwright/test';
import path from 'node:path';

const authenticationScript = path.resolve(
	process.cwd(),
	'assets/js/authentication-form.js'
);

function createMarkup(
	options: {
		purpose?: 'login' | 'registration';
		customFields?: boolean;
		tabs?: boolean;
	} = {}
): string {
	const purpose = options.purpose || 'login';
	const customFields = options.customFields
		? '<div data-custom-field="display_name"><label for="otp-display-name">Display name</label><input id="otp-display-name" name="custom_fields[display_name]" required></div>'
		: '';
	const tabs = options.tabs
		? '<div><button type="button" data-auth-purpose="login" aria-pressed="true">Login</button><button type="button" data-auth-purpose="registration" aria-pressed="false">Register</button></div>'
		: '';
	const method = options.tabs
		? '<div class="mp-otp-auth__field"><label for="otp-method">Authentication method</label><select id="otp-method" data-auth-method><option value="otp">One-time code</option><option value="password">Password</option></select></div>'
		: '';

	return (
		'<div id="otp-auth" class="mp-otp-auth" data-rest-base="http://127.0.0.1/wp-json/melipayamak-otp/v1">' +
		tabs +
		'<form method="post" data-otp-auth-form data-purpose="' +
		purpose +
		'" data-mode="' +
		( options.tabs ? 'both' : 'otp' ) +
		'">' +
		'<label for="otp-phone">Phone</label><input id="otp-phone" name="phone" required>' +
		'<input type="hidden" name="challenge_id" value="">' +
		method +
		customFields +
		'<div data-otp-step hidden><label for="otp-code">Verification code</label><input id="otp-code" name="code"></div>' +
		'<div data-auth-message role="status" aria-live="polite" tabindex="-1"></div>' +
		'<button type="submit" class="mp-otp-auth__submit">' +
		( purpose === 'registration' ? 'Create account' : 'Continue' ) +
		'</button></form></div>'
	);
}

async function loadAuthenticationPage(
	page: import('@playwright/test').Page,
	markup: string
): Promise< void > {
	await page.route( 'http://127.0.0.1/', ( route ) =>
		route.fulfill( {
			status: 200,
			contentType: 'text/html',
			body: markup,
		} )
	);
	await page.goto( 'http://127.0.0.1/' );
	await page.addScriptTag( { path: authenticationScript } );
}

test( 'requests an OTP and reveals the verification step', async ( {
	page,
} ) => {
	let requestPayload: Record< string, unknown > | undefined;

	await page.route( '**/auth/otp/request', async ( route ) => {
		requestPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'browser-challenge',
			} ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup() );
	await page.getByLabel( 'Phone' ).fill( '09123456789' );
	await page.getByRole( 'button', { name: 'Continue' } ).click();

	await expect( page.locator( '[data-otp-step]' ) ).toBeVisible();
	await expect( page.getByLabel( 'Verification code' ) ).toBeVisible();
	await expect( page.locator( '[data-auth-message]' ) ).toContainText(
		'If you receive a verification code'
	);
	expect( requestPayload ).toEqual( {
		phone: '09123456789',
		purpose: 'login',
	} );
} );

test( 'sends registration fields and maps server errors to the matching field', async ( {
	page,
} ) => {
	let verificationPayload: Record< string, unknown > | undefined;

	await page.route( '**/auth/otp/request', ( route ) =>
		route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'registration-challenge',
			} ),
		} )
	);
	await page.route( '**/auth/otp/verify', async ( route ) => {
		verificationPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 400,
			contentType: 'application/json',
			body: JSON.stringify( {
				message: 'Please check this field.',
				data: { field: 'custom_fields.display_name' },
			} ),
		} );
	} );

	await loadAuthenticationPage(
		page,
		createMarkup( { purpose: 'registration', customFields: true } )
	);
	await page.getByLabel( 'Phone' ).fill( '09123456789' );
	await page.getByLabel( 'Display name' ).fill( 'Example User' );
	await page.getByRole( 'button', { name: 'Create account' } ).click();
	await page.getByLabel( 'Verification code' ).fill( '123456' );
	await page.getByRole( 'button', { name: 'Verify code' } ).click();

	await expect( page.getByLabel( 'Display name' ) ).toHaveAttribute(
		'aria-invalid',
		'true'
	);
	await expect( page.locator( '[data-field-error]' ) ).toBeVisible();
	expect( verificationPayload ).toMatchObject( {
		phone: '09123456789',
		custom_fields: { display_name: 'Example User' },
	} );
	expect( verificationPayload ).not.toHaveProperty( 'purpose' );
} );

test( 'switches the unified form between login and registration modes', async ( {
	page,
} ) => {
	await loadAuthenticationPage( page, createMarkup( { tabs: true } ) );

	const methodField = page.locator( '.mp-otp-auth__field' );
	const registrationTab = page.locator(
		'[data-auth-purpose="registration"]'
	);
	const loginTab = page.locator( '[data-auth-purpose="login"]' );

	await registrationTab.click();
	await expect( methodField ).toBeHidden();
	await expect( registrationTab ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect(
		page.getByRole( 'button', { name: 'Create account' } )
	).toBeVisible();

	await loginTab.click();
	await expect( methodField ).toBeVisible();
	await expect( loginTab ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect(
		page.getByRole( 'button', { name: 'Continue' } )
	).toBeVisible();
} );

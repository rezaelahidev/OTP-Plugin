import { expect, test } from '@playwright/test';
import {
	assertLocalTargetResolvesLocally,
	getLocalBaseUrl,
} from './local-target';

const baseUrl = getLocalBaseUrl();

test.beforeEach( async ( { page } ) => {
	await assertLocalTargetResolvesLocally( baseUrl );

	await page.route( '**/*', async ( route ) => {
		const requestUrl = new URL( route.request().url() );
		if ( requestUrl.origin !== baseUrl.origin ) {
			await route.abort( 'blockedbyclient' );
			return;
		}
		await assertLocalTargetResolvesLocally( baseUrl );
		await route.continue();
	} );
} );

async function openAdminSettings( page: import( '@playwright/test' ).Page ) {
	await page.goto( new URL( '/wp-login.php', baseUrl ).href );
	await page.locator( '#user_login' ).fill( process.env.WP_ADMIN_USERNAME as string );
	await page.locator( '#user_pass' ).fill( process.env.WP_ADMIN_PASSWORD as string );
	await Promise.all( [
		page.waitForURL( ( url ) => url.pathname.includes( '/wp-admin/' ), {
			waitUntil: 'domcontentloaded',
		} ),
		page.locator( '#wp-submit' ).click(),
	] );

	const response = await page.goto(
		new URL( '/wp-admin/admin.php?page=melipayamak-otp', baseUrl ).href
	);
	expect( response?.ok() ).toBeTruthy();
	const app = page.locator( '#otp-plugin-admin-app' );
	await expect( app ).toBeVisible( { timeout: 15000 } );
	return app;
}

test( 'supported sender modes expose only their own controls and insert OTP at the caret or selection', async ( {
	page,
} ) => {
	const app = await openAdminSettings( page );
	await app.locator( '#otp-tab-general' ).click();
	const panel = app.locator( '#otp-panel-general' );
	const mode = panel.locator( '#general-sender-mode' );

	await mode.selectOption( 'default' );
	await expect( panel.locator( '#general-sender-line' ) ).toBeVisible();
	await expect( panel.locator( '#specific-custom-message' ) ).toHaveCount( 0 );
	await expect( panel.locator( '#general-pattern-body-id' ) ).toHaveCount( 0 );
	await expect( panel.locator( '#general-smart-backup-line-1' ) ).toHaveCount( 0 );

	await mode.selectOption( 'specific' );
	await expect( panel.locator( '#general-sender-line' ) ).toBeVisible();
	const message = panel.locator( '#specific-custom-message' );
	await expect( message ).toBeVisible();
	const insertButton = panel.getByRole( 'button', {
		name: 'Insert verification code',
	} );

	await message.fill( 'Hello world' );
	await message.evaluate( ( element: HTMLTextAreaElement ) => {
		element.focus();
		element.setSelectionRange( 6, 6 );
	} );
	await insertButton.click();
	await expect( message ).toHaveValue( 'Hello {{otp}}world' );
	await expect.poll( () =>
		message.evaluate( ( element: HTMLTextAreaElement ) => element.selectionStart )
	).toBe( 13 );

	await message.fill( 'Hello world' );
	await message.evaluate( ( element: HTMLTextAreaElement ) => {
		element.focus();
		element.setSelectionRange( 6, 11 );
	} );
	await insertButton.click();
	await expect( message ).toHaveValue( 'Hello {{otp}}' );

	await mode.selectOption( 'service' );
	await expect( panel.locator( '#general-sender-line' ) ).toHaveCount( 0 );
	await expect( panel.locator( '#general-pattern-body-id' ) ).toBeVisible();
	await expect( message ).toHaveCount( 0 );
	await expect(
		panel.locator( '.otp-app__card' ).filter( {
			hasText: 'Pattern variables (experimental)',
		} )
	).toBeVisible();

	await mode.selectOption( 'smart' );
	for ( const id of [
		'general-smart-backup-line-1',
		'general-smart-backup-line-2',
		'general-smart-backup-line-3',
	] ) {
		await expect( panel.locator( `#${ id }` ) ).toBeVisible();
	}
	await expect( panel.locator( '#general-pattern-body-id' ) ).toHaveCount( 0 );
	await expect( message ).toHaveCount( 0 );

	await mode.selectOption( 'unconfigured' );
	await expect( panel.locator( '#general-sender-line' ) ).toHaveCount( 0 );
	await expect( panel.locator( '#general-pattern-body-id' ) ).toHaveCount( 0 );
	await expect( panel.locator( '#general-smart-backup-line-1' ) ).toHaveCount( 0 );
	await expect( message ).toHaveCount( 0 );
} );

test( 'default authentication fields remain visible without the temporary profile selector', async ( {
	page,
} ) => {
	const app = await openAdminSettings( page );
	await app.locator( '#otp-tab-general' ).click();

	const panel = app.locator( '#otp-panel-general' );
	await expect( panel.locator( '#provider-auth-model' ) ).toHaveCount( 0 );
	const legacyUsername = panel.locator( '#legacy-webservice-username' );
	const legacyPassword = panel.locator( '#legacy-webservice-password' );

	await expect( legacyUsername ).toBeVisible();
	await expect( legacyPassword ).toBeVisible();
	await expect( legacyPassword ).toHaveAttribute( 'type', 'password' );
	await expect( panel.locator( '#console-rest-auth-token' ) ).toHaveCount( 0 );
	await legacyUsername.fill( 'fixture-user' );
	await legacyPassword.fill( 'fixture-password' );
	await expect( legacyUsername ).toHaveValue( 'fixture-user' );
	await expect( legacyPassword ).toHaveValue( 'fixture-password' );
	await expect(
		panel.getByRole( 'button', { name: /clear/i } )
	).toHaveCount( 0 );
	await app.locator( '#otp-tab-otp-settings' ).click();
	const otpSettings = app.locator( '#otp-panel-otp-settings' );
	await expect( otpSettings.locator( '#delivery-channel-sms' ) ).toBeEnabled();
	await expect( otpSettings.locator( '#delivery-channel-voice' ) ).toBeEnabled();
	await expect( app.locator( '.otp-app__save-button' ) ).toBeEnabled();
} );

test( 'saved credential fields show server-masked previews without exposing stored values', async ( {
	page,
} ) => {
	await page.route(
		'**/wp-admin/admin.php?page=melipayamak-otp',
		async ( route ) => {
			const response = await route.fetch();
			let html = await response.text();
			html = html
				.replace(
					/"auth_model"\s*:\s*"[^"]*"/,
					'"auth_model":"unconfigured"'
				)
				.replace(
					/"username_configured"\s*:\s*false/g,
					'"username_configured":true'
				)
				.replace(
					/"password_configured"\s*:\s*false/g,
					'"password_configured":true'
				)
				.replace(
					/"username_masked"\s*:\s*""/g,
					'"username_masked":"us********er"'
				)
				.replace(
					/"password_masked"\s*:\s*""/g,
					'"password_masked":"pa********rd"'
				);
			expect( html ).toMatch( /"auth_model"\s*:\s*"unconfigured"/ );
			expect( html ).toMatch( /"username_configured"\s*:\s*true/ );
			expect( html ).toMatch( /"password_configured"\s*:\s*true/ );
			expect( html ).not.toContain( 'synthetic-secret-fixture' );
			await route.fulfill( { response, body: html } );
		}
	);

	const app = await openAdminSettings( page );
	await app.locator( '#otp-tab-general' ).click();
	const panel = app.locator( '#otp-panel-general' );
	const username = panel.locator( '#legacy-webservice-username' );
	const password = panel.locator( '#legacy-webservice-password' );

	await expect( username ).toHaveValue( 'us********er' );
	await expect( password ).toHaveValue( 'pa********rd' );
	await expect( username ).toHaveAttribute( 'type', 'text' );
	await expect( password ).toHaveAttribute( 'type', 'text' );

	await password.focus();
	await expect( password ).toHaveValue( '' );
	await expect( password ).toHaveAttribute( 'type', 'password' );
	await password.blur();
	await expect( password ).toHaveValue( 'pa********rd' );

	await password.fill( 'replacement-password' );
	await expect( password ).toHaveValue( 'replacement-password' );
	await expect( password ).toHaveAttribute( 'type', 'password' );
	await password.blur();
	await expect( password ).toHaveValue( 'replacement-password' );
} );


test( 'Visitor delivery channels are the final card in OTP Settings', async ( {
	page,
} ) => {
	const app = await openAdminSettings( page );
	const general = app.locator( '#otp-panel-general' );
	const otpSettings = app.locator( '#otp-panel-otp-settings' );

	await expect(
		general.getByText( 'Visitor delivery channels', { exact: true } )
	).toHaveCount( 0 );
	await expect(
		general.getByText(
			'Choose a sender mode when you are ready to configure a line. No provider connection is attempted.',
			{ exact: true }
		)
	).toHaveCount( 0 );
	await app.locator( '#otp-tab-otp-settings' ).click();

	const cards = otpSettings.locator( '.otp-app__card' );
	await expect( cards ).toHaveCount( 3 );
	const deliveryCard = cards.nth( 2 );
	await expect(
		deliveryCard.locator( '.otp-divider__label' )
	).toHaveText( 'Visitor delivery channels' );
	await expect(
		deliveryCard.getByText(
			'Choose a sender mode when you are ready to configure a line. No provider connection is attempted.',
			{ exact: true }
		)
	).toBeVisible();
	await expect( deliveryCard.locator( '#delivery-channel-sms' ) ).toBeVisible();
	await expect( deliveryCard.locator( '#delivery-channel-voice' ) ).toBeVisible();
	await expect( deliveryCard.locator( '#delivery-default-channel' ) ).toBeVisible();
} );

test( 'experimental provider controls are gated, sender settings persist, and the panel follows locale direction', async ( {
	page,
} ) => {
	const app = await openAdminSettings( page );
	await app.locator( '#otp-tab-general' ).click();
	const panel = app.locator( '#otp-panel-general' );

	await expect(
		panel.locator( '.otp-app__card' ).filter( {
			hasText: 'OTP delivery provider',
		} )
	).toHaveCount( 0 );

	// Exercise the enabled presentation path without changing the environment or
	// relying on a developer's local .env file.
	await page.route(
		'**/wp-admin/admin.php?page=melipayamak-otp',
		async ( route ) => {
			const response = await route.fetch();
			let html = await response.text();
			html = html.replace(
				/"experimentalProviderCard"\s*:\s*false/,
				'"experimentalProviderCard":true'
			);
			html = html.replace(
				/"experimentalPatternVariables"\s*:\s*false/,
				'"experimentalPatternVariables":true'
			);
			expect( html ).toContain( '"experimentalProviderCard":true' );
			expect( html ).toContain( '"experimentalPatternVariables":true' );
			await route.fulfill( { response, body: html } );
		}
	);
	await page.reload();
	await expect(
		panel.locator( '.otp-app__card' ).filter( {
			hasText: 'OTP delivery provider',
		} )
	).toBeVisible();

	const mode = panel.locator( '#general-sender-mode' );
	await mode.selectOption( 'specific' );
	await panel.locator( '#general-sender-line' ).fill( '50004001' );
	await panel.locator( '#specific-custom-message' ).fill(
		'Your verification code is {{otp}}'
	);
	const saveButton = app.locator( '.otp-app__save-button' );
	await saveButton.click();
	await expect( app.locator( '.otp-app__save-feedback' ) ).toContainText(
		'Settings saved.'
	);

	await page.unroute( '**/wp-admin/admin.php?page=melipayamak-otp' );
	await page.reload();
	await app.locator( '#otp-tab-general' ).click();
	await expect( app.locator( '#general-sender-mode' ) ).toHaveValue( 'specific' );
	await expect( app.locator( '#general-sender-line' ) ).toHaveValue( '50004001' );
	await expect( app.locator( '#specific-custom-message' ) ).toHaveValue(
		'Your verification code is {{otp}}'
	);

	// Restore the General tab defaults so this test does not affect later tests.
	const resetMenuTrigger = app.getByRole( 'button', { name: 'Reset' } );
	await resetMenuTrigger.click();
	await app.getByRole( 'menuitem', { name: 'Reset General' } ).click();
	await expect( app.locator( '#general-sender-mode' ) ).toHaveValue( 'unconfigured' );
	await saveButton.click();
	await expect( app.locator( '.otp-app__save-feedback' ) ).toContainText(
		'Settings saved.'
	);

	await page.unroute( '**/wp-admin/admin.php?page=melipayamak-otp' );
	await page.route(
		'**/wp-admin/admin.php?page=melipayamak-otp',
		async ( route ) => {
			const response = await route.fetch();
			let html = await response.text();
			html = html.replace(
				/(<div\s+id="otp-plugin-admin-app"\s+dir=")ltr(")/,
				'$1rtl$2'
			);
			html = html.replace(
				/(<div\s+id="otp-plugin-admin-app"[\s\S]*?\s+lang=")[^"]+(")/,
				'$1fa-IR$2'
			);
			html = html.replace( /"siteLocale":"[^"]+"/, '"siteLocale":"fa-IR"' );
			expect( html ).toContain( 'dir="rtl"' );
			expect( html ).toContain( 'lang="fa-IR"' );
			expect( html ).toContain( '"siteLocale":"fa-IR"' );
			await route.fulfill( { response, body: html } );
		}
	);
	await page.reload();
	await expect( app ).toHaveAttribute( 'dir', 'rtl' );
	expect(
		await app.locator( '#otp-panel-general' ).evaluate(
			( element ) => getComputedStyle( element ).direction
		)
	).toBe( 'rtl' );
} );

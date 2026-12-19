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

async function signIn( page: import( '@playwright/test' ).Page ) {
	await page.goto( new URL( '/wp-login.php', baseUrl ).href );
	await page.locator( '#user_login' ).fill( process.env.WP_ADMIN_USERNAME as string );
	await page.locator( '#user_pass' ).fill( process.env.WP_ADMIN_PASSWORD as string );
	await Promise.all( [
		page.waitForURL( ( url ) => url.pathname.includes( '/wp-admin/' ), {
			waitUntil: 'domcontentloaded',
		} ),
		page.locator( '#wp-submit' ).click(),
	] );
}

test( 'opens the native usage guide from the one-time activation destination', async ( {
	page,
} ) => {
	const authenticationRequests: string[] = [];
	page.on( 'request', ( request ) => {
		if ( /\/auth\//.test( request.url() ) ) {
			authenticationRequests.push( request.url() );
		}
	} );
	await signIn( page );
	await page.goto(
		new URL( '/wp-admin/admin.php?page=melipayamak-otp&guide=1', baseUrl ).href
	);

	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await expect(
		dialog.getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();

	const demo = dialog.locator( '.otp-usage-demo' );
	await expect( demo ).toBeVisible();
	await expect( demo ).toHaveAttribute( 'data-template', 'basic' );
	await expect(
		demo.locator( 'form, input, button, select, textarea' )
	).toHaveCount( 0 );
	await expect(
		demo.locator( '.otp-usage-demo__stage--phone .otp-usage-demo__field' )
	).toHaveCount( 1 );
	await expect(
		demo.locator( '.otp-usage-demo__stage--code .otp-usage-demo__digits' )
	).toHaveCount( 1 );
	await expect(
		demo.locator( '.otp-usage-demo__card' )
	).toHaveAttribute( 'aria-hidden', 'true' );
	await expect( demo.locator( '.screen-reader-text' ) ).toContainText(
		'The preview shows phone entry followed by a verification-code step.'
	);
	await expect(
		demo.locator( 'a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])' )
	).toHaveCount( 0 );
	expect( authenticationRequests ).toHaveLength( 0 );
	await expect( page ).not.toHaveURL( /[?&]guide=1(?:&|$)/ );

	await dialog.getByRole( 'button', { name: 'Finish guide' } ).click();
	await expect( dialog ).toBeHidden();

	await page.reload();
	await expect( dialog ).toHaveCount( 0 );
} );

test( 'supports routine visits, dismissal, and reopening at the welcome page', async ( {
	page,
} ) => {
	await signIn( page );
	await page.goto(
		new URL( '/wp-admin/admin.php?page=melipayamak-otp', baseUrl ).href
	);

	const adminApp = page.locator( '#otp-plugin-admin-app' );
	await expect( adminApp ).toBeVisible( { timeout: 15000 } );
	await expect( page.getByRole( 'dialog' ) ).toHaveCount( 0 );

	const settingsBefore = await page.evaluate( () =>
		JSON.stringify( window.melipayamakOtpAdmin?.bootstrap?.settings )
	);
	const unexpectedRequests: string[] = [];
	page.on( 'request', ( request ) => {
		const requestUrl = new URL( request.url() );
		const path = requestUrl.pathname;
		if (
			/\/(?:auth|provider)\//.test( path ) ||
			( /\/settings(?:\/|$)/.test( path ) && request.method() !== 'GET' )
		) {
			unexpectedRequests.push( request.url() );
		}
	} );

	const reopenButton = adminApp.getByRole( 'button', { name: 'Usage guide' } );
	await reopenButton.click();
	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await expect(
		dialog.getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();

	// Dismiss through the native Guide/Modal keyboard behavior.
	await page.keyboard.press( 'Escape' );
	await expect( dialog ).toBeHidden();
	await expect( reopenButton ).toBeFocused();

	// Reopening must create a fresh guide session, not resume the last page.
	await reopenButton.click();
	await expect( dialog ).toBeVisible();
	await expect(
		dialog.getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Continue' } ).click();
	await expect(
		dialog.getByRole( 'heading', {
			name: 'Add the form with the WordPress block editor',
		} )
	).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Continue' } ).click();
	await expect(
		dialog.getByRole( 'heading', { name: 'Add the form with a shortcode' } )
	).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Finish guide' } ).click();
	await expect( dialog ).toBeHidden();

	await page.reload();
	await expect( page.getByRole( 'dialog' ) ).toHaveCount( 0 );
	const settingsAfter = await page.evaluate( () =>
		JSON.stringify( window.melipayamakOtpAdmin?.bootstrap?.settings )
	);
	expect( settingsAfter ).toBe( settingsBefore );
	expect( unexpectedRequests ).toHaveLength( 0 );
} );



test( 'explains Gutenberg and shortcode placement and opens Styles settings', async ( {
	page,
} ) => {
	await page.addInitScript( () => {
		Object.defineProperty( navigator, 'clipboard', {
			configurable: true,
			value: {
				writeText: async ( value: string ) => {
					(
						window as Window & {
							__otpCopiedShortcode?: string;
						}
					).__otpCopiedShortcode = value;
				},
			},
		} );
	} );
	await signIn( page );
	await page.goto(
		new URL( '/wp-admin/admin.php?page=melipayamak-otp&guide=1', baseUrl ).href
	);

	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Continue' } ).click();
	await expect(
		dialog.getByRole( 'heading', {
			name: 'Add the form with the WordPress block editor',
		} )
	).toBeVisible();
	await expect(
		dialog.locator( '.otp-usage-guide__block-result code' )
	).toHaveText( 'melipayamak-otp/authentication' );
	await expect(
		dialog.locator( '.otp-usage-guide__block-illustration' )
	).toBeVisible();

	await dialog.getByRole( 'button', { name: 'Continue' } ).click();
	await expect(
		dialog.getByRole( 'heading', { name: 'Add the form with a shortcode' } )
	).toBeVisible();
	await expect(
		dialog.locator( '.otp-usage-guide__shortcode-control code' )
	).toHaveText( '[melipayamak_otp_auth]' );
	const copyButton = dialog.getByRole( 'button', { name: 'Copy shortcode' } );
	await copyButton.focus();
	await page.keyboard.press( 'Enter' );
	await expect(
		dialog.getByRole( 'status' )
	).toHaveText( 'Shortcode copied.' );
	expect(
		await page.evaluate(
			() =>
				(
					window as Window & {
						__otpCopiedShortcode?: string;
					}
				).__otpCopiedShortcode
		)
	).toBe( '[melipayamak_otp_auth]' );

	await dialog.getByRole( 'button', { name: 'Open Styles settings' } ).click();
	await expect( dialog ).toBeHidden();
	await expect( page ).toHaveURL( /#styles$/ );
	await expect( page.getByRole( 'heading', { name: 'Styles', exact: true } ) ).toBeVisible();
} );

test( 'keeps the Basic preview within a narrow viewport', async ( { page } ) => {
	await page.setViewportSize( { width: 390, height: 844 } );
	await signIn( page );
	await page.goto(
		new URL( '/wp-admin/admin.php?page=melipayamak-otp&guide=1', baseUrl ).href
	);

	const demo = page.getByRole( 'dialog' ).locator( '.otp-usage-demo' );
	await expect( demo ).toBeVisible();
	const dimensions = await demo.evaluate( ( element ) => {
		const bounds = element.getBoundingClientRect();
		return {
			right: bounds.right,
			viewportWidth: window.innerWidth,
			documentWidth: document.documentElement.scrollWidth,
		};
	} );

	expect( dimensions.right ).toBeLessThanOrEqual( dimensions.viewportWidth + 1 );
	expect( dimensions.documentWidth ).toBeLessThanOrEqual(
		dimensions.viewportWidth + 1
	);
} );

test( 'keeps the preview still when reduced motion is requested', async ( {
	page,
} ) => {
	await page.emulateMedia( { reducedMotion: 'reduce' } );
	await signIn( page );
	await page.goto(
		new URL( '/wp-admin/admin.php?page=melipayamak-otp&guide=1', baseUrl ).href
	);

	const demo = page.getByRole( 'dialog' ).locator( '.otp-usage-demo' );
	await expect( demo ).toBeVisible();
	const animationName = await demo
		.locator( '.otp-usage-demo__stage--phone' )
		.evaluate( ( element ) => getComputedStyle( element ).animationName );
	expect( animationName ).toBe( 'none' );
} );

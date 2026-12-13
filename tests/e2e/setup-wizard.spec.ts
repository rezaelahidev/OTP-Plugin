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
	await page.goto(
		new URL( '/wp-admin/admin.php?page=melipayamak-otp', baseUrl ).href
	);
	const adminApp = page.locator( '#otp-plugin-admin-app' );
	await expect( adminApp ).toBeVisible( { timeout: 15000 } );
	return adminApp;
}

test( 'opens only from the explicit setup entry point and resumes saved progress', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await expect( page.getByRole( 'dialog' ) ).toHaveCount( 0 );

	await adminApp.getByRole( 'button', { name: 'Setup guide' } ).click();
	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await expect(
		dialog.getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Skip setup' } ).click();
	await expect( dialog ).toBeHidden();

	await adminApp.getByRole( 'button', { name: 'Setup guide' } ).click();
	await expect( dialog ).toBeVisible();
	await expect(
		dialog.getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();
	await expect( dialog.getByRole( 'progressbar' ) ).toHaveAttribute(
		'aria-valuenow',
		'20'
	);

	await dialog.getByRole( 'button', { name: 'Continue' } ).click();
	await expect(
		dialog.getByRole( 'heading', { name: 'SMS provider' } )
	).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Continue' } ).click();
	await expect(
		dialog.getByRole( 'heading', { name: 'Authentication' } )
	).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Back' } ).click();
	await expect(
		dialog.getByRole( 'heading', { name: 'SMS provider' } )
	).toBeVisible();

	await dialog.getByRole( 'button', { name: 'Save progress and exit setup' } ).click();
	await expect( dialog ).toBeHidden();

	await adminApp.getByRole( 'button', { name: 'Setup guide' } ).click();
	await expect(
		page.getByRole( 'dialog' ).getByRole( 'heading', { name: 'SMS provider' } )
	).toBeVisible();

	await page.getByRole( 'dialog' ).getByRole( 'button', { name: 'Skip setup' } ).click();
	await expect( page.getByRole( 'dialog' ) ).toBeHidden();

	await adminApp.getByRole( 'button', { name: 'Setup guide' } ).click();
	await expect(
		page.getByRole( 'dialog' ).getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();

	const surface = page.locator( '.otp-setup-wizard__surface' );
	for ( const viewport of [
		{ width: 390, height: 844 },
		{ width: 360, height: 800 },
	] ) {
		await page.setViewportSize( viewport );
		await expect( surface ).toBeVisible();
		const dimensions = await surface.evaluate( ( element ) => ( {
			width: element.getBoundingClientRect().width,
			viewport: document.documentElement.clientWidth,
		} ) );
		expect( dimensions.width ).toBeLessThanOrEqual( dimensions.viewport );
	}

	for ( let step = 0; step < 4; step++ ) {
		await page.getByRole( 'dialog' ).getByRole( 'button', { name: 'Continue' } ).click();
	}
	await expect(
		page.getByRole( 'dialog' ).getByRole( 'heading', { name: 'Review and finish' } )
	).toBeVisible();
	await page.getByRole( 'dialog' ).getByRole( 'button', { name: 'Finish guide' } ).click();
	await expect( page.getByRole( 'dialog' ) ).toBeHidden();

	await page.reload();
	await expect( adminApp ).toBeVisible();
	await expect( page.getByRole( 'dialog' ) ).toHaveCount( 0 );
} );

test( 'offers the first-run wizard through a non-blocking activation notice', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.getByRole( 'button', { name: 'Setup guide' } ).click();

	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Skip setup' } ).click();
	await expect( dialog ).toBeHidden();

	await adminApp.getByRole( 'button', { name: 'Setup guide' } ).click();
	await expect(
		dialog.getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Save progress and exit setup' } ).click();
	await expect( dialog ).toBeHidden();

	await page.goto( new URL( '/wp-admin/plugins.php', baseUrl ).href );
	const setupNotice = page.getByRole( 'link', { name: 'Open the setup guide' } );
	await expect( setupNotice ).toBeVisible();
	await setupNotice.click();
	await expect( page ).toHaveURL( /page=melipayamak-otp.*setup=1/ );
	await expect( page.getByRole( 'dialog' ) ).toBeVisible();
	await expect(
		page.getByRole( 'dialog' ).getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();
} );

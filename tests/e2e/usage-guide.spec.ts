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
	await signIn( page );
	await page.goto(
		new URL( '/wp-admin/admin.php?page=melipayamak-otp&guide=1', baseUrl ).href
	);

	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await expect(
		dialog.getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();
	await expect( page ).not.toHaveURL( /[?&]guide=1(?:&|$)/ );

	await dialog.getByRole( 'button', { name: 'Finish guide' } ).click();
	await expect( dialog ).toBeHidden();

	await page.reload();
	await expect( dialog ).toHaveCount( 0 );
} );

test( 'does not open on routine visits and can be reopened from plugin settings', async ( {
	page,
} ) => {
	await signIn( page );
	await page.goto(
		new URL( '/wp-admin/admin.php?page=melipayamak-otp', baseUrl ).href
	);

	const adminApp = page.locator( '#otp-plugin-admin-app' );
	await expect( adminApp ).toBeVisible( { timeout: 15000 } );
	await expect( page.getByRole( 'dialog' ) ).toHaveCount( 0 );

	await adminApp.getByRole( 'button', { name: 'Usage guide' } ).click();
	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await expect(
		dialog.getByRole( 'heading', { name: 'Welcome to MeliPayamak OTP' } )
	).toBeVisible();
	await dialog.getByRole( 'button', { name: 'Finish guide' } ).click();
	await expect( dialog ).toBeHidden();
} );

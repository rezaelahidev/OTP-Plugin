import { expect, test } from '@playwright/test';
import {
	assertLocalTargetResolvesLocally,
	getLocalBaseUrl,
} from './local-target';

const baseUrl = getLocalBaseUrl();
const tabIds = [
	'dashboard',
	'general',
	'login-register',
	'otp-settings',
	'styles',
	'woocommerce',
	'logs',
	'test',
	'advanced',
];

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

test( 'selecting each admin tab displays its matching panel', async ( {
	page,
} ) => {
	await page.goto( new URL( '/wp-login.php', baseUrl ).href );
	await page
		.locator( '#user_login' )
		.fill( process.env.WP_ADMIN_USERNAME as string );
	await page
		.locator( '#user_pass' )
		.fill( process.env.WP_ADMIN_PASSWORD as string );
	await page.locator( '#wp-submit' ).click();
	await expect( page ).toHaveURL( /\/wp-admin(?:\/|$)/ );

	const profileResponse = await page.goto(
		new URL( '/wp-admin/profile.php', baseUrl ).href
	);
	const profileBody = await page.locator( 'body' ).innerText();

	expect(
		profileResponse?.ok(),
		`The browser session could not access the authenticated profile page: ${ profileResponse?.status() ?? 'no response' }. ${ profileBody.slice( 0, 500 ) }`
	).toBeTruthy();
	await expect( page ).toHaveURL( /\/wp-admin\/profile\.php(?:\?|$)/ );
	await expect( page.locator( '#your-profile' ) ).toBeVisible();

	const profileRole = page.locator( '#role' );
	if ( await profileRole.count() ) {
		await expect( profileRole ).toHaveValue( 'administrator' );
	}

	const pluginMenuLink = page.locator(
		'#adminmenu a[href="admin.php?page=melipayamak-otp"]'
	);
	const pluginMenuCount = await pluginMenuLink.count();
	if ( 1 !== pluginMenuCount ) {
		const adminMenuText = await page.locator( '#adminmenu' ).innerText();
		throw new Error(
			`The authenticated HTTP admin request did not render the MeliPayamak OTP menu entry. Menu text: ${ adminMenuText.slice( 0, 1200 ) }`
		);
	}

	const adminUrl = new URL(
		'/wp-admin/admin.php?page=melipayamak-otp',
		baseUrl
	);
	const adminResponse = await page.goto( adminUrl.href );
	const adminResponseBody = await page.locator( 'body' ).innerText();

	expect(
		adminResponse?.ok(),
		`Admin page request failed: ${ adminResponse?.status() ?? 'no response' } at ${ page.url() }. Response text: ${ adminResponseBody.slice( 0, 800 ) }`
	).toBeTruthy();

	const adminApp = page.locator( '#otp-plugin-admin-app' );
	await expect( adminApp ).toBeVisible();

	const tabs = adminApp.getByRole( 'tab' );
	await expect( tabs ).toHaveCount( tabIds.length );

	for ( const tabId of tabIds ) {
		const tab = adminApp.locator( `#otp-tab-${ tabId }` );
		await tab.click();

		await expect( tab ).toHaveAttribute( 'aria-selected', 'true' );

		const panel = adminApp.locator( `#otp-panel-${ tabId }` );
		await expect( panel ).toBeVisible();
		await expect( tab ).toHaveAttribute(
			'aria-controls',
			`otp-panel-${ tabId }`
		);
		await expect( panel ).toHaveAttribute(
			'aria-labelledby',
			`otp-tab-${ tabId }`
		);
		await expect( panel.locator( 'h2' ) ).toBeVisible();
	}
} );

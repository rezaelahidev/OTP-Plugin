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
	await page.locator( '#user_login' ).fill( process.env.WP_ADMIN_USERNAME as string );
	await page.locator( '#user_pass' ).fill( process.env.WP_ADMIN_PASSWORD as string );
	await Promise.all( [
		page.waitForURL( ( url ) => url.pathname.includes( '/wp-admin/' ) ),
		page.locator( '#wp-submit' ).click(),
	] );

	const adminUrl = new URL(
		'/wp-admin/admin.php?page=melipayamak-otp',
		baseUrl
	);
	const adminResponse = await page.goto( adminUrl.href );
	const responseBody = await page.locator( 'body' ).innerText();

	expect(
		adminResponse?.ok(),
		`Admin page request failed: ${ adminResponse?.status() ?? 'no response' }. ${ responseBody.slice( 0, 800 ) }`
	).toBeTruthy();

	const adminApp = page.locator( '#otp-plugin-admin-app' );
	await expect( adminApp ).toBeVisible( { timeout: 15000 } );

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

	await adminApp.locator( '#otp-tab-styles' ).click();
	const styleControlIds = [
		'authentication-template',
		'logo-enabled',
		'copyright-enabled',
		'copyright-text',
		'style-background-color',
		'style-text-color',
		'style-accent-color',
		'style-border-color',
		'style-border-radius',
		'style-content-width',
		'style-spacing',
		'style-font-size',
		'style-alignment',
	];

	for ( const controlId of styleControlIds ) {
		await expect( adminApp.locator( `#${ controlId }` ) ).toBeVisible();
	}

	await expect(
		adminApp.locator( '#authentication-template' )
	).toHaveValue( 'basic' );
	await expect( adminApp.locator( '#style-content-width' ) ).toHaveValue( '0' );
	await expect( adminApp.locator( '#style-border-radius' ) ).toHaveValue( '-1' );

	await adminApp.locator( '#otp-tab-test' ).click();
	const testPanel = adminApp.locator( '#otp-panel-test' );
	await expect( testPanel.getByLabel( 'Recipient phone number' ) ).toBeVisible();
	await expect(
		testPanel.getByRole( 'button', { name: 'Send test code' } )
	).toBeVisible();
} );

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

async function openAdminSettings( page: import( '@playwright/test' ).Page ) {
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
	return adminApp;
}

test( 'selecting each admin tab displays its matching panel', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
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

	await adminApp.locator( '#otp-tab-general' ).click();
	const authenticationCard = adminApp.getByRole( 'region', {
		name: 'MeliPayamak Authentication',
	} );
	await expect( authenticationCard ).toHaveClass( /otp-app__card--wide/ );
	await expect( adminApp.locator( '#provider-auth-model' ) ).toHaveCount( 0 );
	await expect(
		authenticationCard.locator( '#legacy-webservice-password' )
	).toHaveAttribute( 'type', 'password' );
	await expect(
		authenticationCard.locator( '#console-rest-auth-token' )
	).toHaveAttribute( 'type', 'password' );
	await expect(
		authenticationCard.locator( '#legacy-webservice-username' )
	).toBeVisible();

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

	await adminApp.locator( '#otp-tab-login-register' ).click();
	const loginPanel = adminApp.locator( '#otp-panel-login-register' );
	await expect( loginPanel.locator( '#redirect-page-id' ) ).toBeVisible();
	await expect(
		loginPanel.getByRole( 'button', { name: 'Add custom field' } )
	).toBeVisible();
	await loginPanel.getByRole( 'button', { name: 'Add custom field' } ).click();
	await expect( loginPanel.locator( '#custom-field-0-label' ) ).toBeVisible();

	await adminApp.locator( '#otp-tab-otp-settings' ).click();
	const otpPanel = adminApp.locator( '#otp-panel-otp-settings' );
	for ( const controlId of [
		'login-line-number',
		'send-voice-logic',
		'smart-sms-logic',
		'fallback-bale',
		'fallback-voice',
	] ) {
		await expect( otpPanel.locator( `#${ controlId }` ) ).toBeVisible();
	}

	await adminApp.locator( '#otp-tab-advanced' ).click();
	const advancedPanel = adminApp.locator( '#otp-panel-advanced' );
	await expect( advancedPanel.locator( '#webhook-enabled' ) ).toBeVisible();
	await expect( advancedPanel.locator( '#redirect-page-id' ) ).toHaveCount( 0 );
	await expect( advancedPanel.getByRole( 'button', { name: 'Add custom field' } ) ).toHaveCount( 0 );

	await expect(
		adminApp.locator( '.otp-app__breadcrumbs [aria-current="page"]' )
	).toHaveText( 'Advanced' );
	await expect(
		adminApp.locator( '.otp-app__tab .otp-app__icon' )
	).toHaveCount( tabIds.length );

	const grid = advancedPanel.locator( '.otp-app__panel-content' );
	await expect( grid ).toHaveCSS( 'display', 'grid' );
	await page.setViewportSize( { width: 700, height: 900 } );
	const mobileColumnCount = await grid.evaluate(
		( element ) => getComputedStyle( element ).gridTemplateColumns.split( ' ' ).length
	);
	expect( mobileColumnCount ).toBe( 1 );
	await page.setViewportSize( { width: 1280, height: 900 } );
	const desktopColumnCount = await grid.evaluate(
		( element ) => getComputedStyle( element ).gridTemplateColumns.split( ' ' ).length
	);
	expect( desktopColumnCount ).toBe( 12 );

	await adminApp.locator( '#otp-tab-test' ).click();
	const testPanel = adminApp.locator( '#otp-panel-test' );
	await expect( testPanel.getByLabel( 'Recipient phone number' ) ).toBeVisible();
	await expect(
		testPanel.getByRole( 'button', { name: 'Send test code' } )
	).toBeVisible();
} );

test( 'toggle label, switch hit target, keyboard, and RTL/LTR all update once', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-advanced' ).click();

	const toggle = adminApp.locator( '#webhook-enabled' );
	const label = adminApp.locator( 'label[for="webhook-enabled"]' );
	const switchSurface = toggle.locator( 'xpath=..' );
	const initialChecked = await toggle.isChecked();

	await label.click();
	await expect( toggle ).toBeChecked( { checked: ! initialChecked } );

	await switchSurface.click( { position: { x: 7, y: 13 } } );
	await expect( toggle ).toBeChecked( { checked: initialChecked } );

	await switchSurface.click( { position: { x: 36, y: 13 } } );
	await expect( toggle ).toBeChecked( { checked: ! initialChecked } );

	await toggle.focus();
	await expect( toggle ).toBeFocused();
	await page.keyboard.press( 'Space' );
	await expect( toggle ).toBeChecked( { checked: initialChecked } );

	for ( const direction of [ 'ltr', 'rtl' ] ) {
		await adminApp.evaluate( ( element, dir ) => {
			element.setAttribute( 'dir', dir );
		}, direction );
		await switchSurface.click( { position: { x: 22, y: 13 } } );
		await expect( toggle ).toBeChecked( { checked: ! initialChecked } );
		await switchSurface.click( { position: { x: 22, y: 13 } } );
		await expect( toggle ).toBeChecked( { checked: initialChecked } );
	}
} );

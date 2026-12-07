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

const tabIconNames: Record< string, string > = {
	dashboard: 'home-2',
	general: 'settings',
	'login-register': 'users',
	'otp-settings': 'shield-check',
	styles: 'palette',
	woocommerce: 'shopping-bag',
	logs: 'file-text',
	test: 'send',
	advanced: 'adjustments-horizontal',
};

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
	await expect( adminApp.locator( '.otp-app__save-button [data-icon]' ) ).toHaveCount( 0 );
	await expect( adminApp.locator( '.otp-app__mobile-back [data-icon]' ) ).toHaveCount( 0 );
	await expect(
		page.locator( '#toplevel_page_melipayamak-otp .wp-menu-image' )
	).toHaveCSS( 'background-image', /data:image/ );
	return adminApp;
}

test( 'selecting each admin tab displays its matching panel', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	const tabs = adminApp.getByRole( 'tab' );
	await expect( tabs ).toHaveCount( tabIds.length );
	await expect(
		adminApp.locator( '.otp-app__breadcrumbs [aria-current="page"]' )
	).toHaveText( 'Dashboard' );
	await expect(
		adminApp.getByRole( 'navigation', { name: 'Breadcrumb' } )
	).toBeVisible();
	await expect(
		adminApp.getByRole( 'navigation', { name: 'Settings sections' } )
	).toBeVisible();

	for ( const tabId of tabIds ) {
		const tab = adminApp.locator( `#otp-tab-${ tabId }` );
		await tab.click();

		await expect( tab ).toHaveAttribute( 'aria-selected', 'true' );
		await expect( tab.locator( '[data-icon]' ) ).toHaveCount( 1 );
		await expect( tab.locator( '[data-icon]' ) ).toHaveAttribute(
			'data-icon',
			tabIconNames[ tabId ]
		);
		await expect( tab.locator( '[data-icon]' ) ).toHaveCSS(
			'mask-image',
			/data:image\/svg\+xml/
		);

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
		await expect( panel.locator( 'h2 [data-icon]' ) ).toHaveCount( 0 );
		await expect(
			panel.locator( '.otp-app__card-title [data-icon]' )
		).toHaveCount( 0 );
		await expect(
			panel.locator(
				'button:not(.otp-app__pattern-action) [data-icon]'
			)
		).toHaveCount( 0 );
		await expect(
			adminApp.locator( '.otp-app__breadcrumbs [aria-current="page"]' )
		).toHaveText( await tab.innerText() );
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
	const sendTestButton = testPanel.getByRole( 'button', {
		name: 'Send test code',
	} );
	await expect( sendTestButton ).toBeVisible();
	await testPanel
		.getByLabel( 'Recipient phone number' )
		.fill( '09121234567' );
	await expect( sendTestButton ).toBeDisabled();
	await expect( testPanel.getByRole( 'status' ) ).toContainText(
		'Configure the Legacy WebService credentials and a valid delivery method before sending a test code.'
	);
} );


test( 'pattern variable actions use suitable Tabler icons without hiding labels', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-general' ).click();

	const generalPanel = adminApp.locator( '#otp-panel-general' );
	await generalPanel.locator( '#provider-delivery-method' ).selectOption( 'pattern' );

	const actionIcon = ( label: string ) =>
		generalPanel
			.getByRole( 'button', { name: label } )
			.locator( '[data-icon]' );

	for ( const [ label, icon ] of [
		[ 'Add pattern argument', 'plus' ],
		[ 'Add part to this argument', 'plus' ],
		[ 'Move argument up', 'arrow-up' ],
		[ 'Move argument down', 'arrow-down' ],
		[ 'Remove argument', 'trash' ],
	] ) {
		await expect( actionIcon( label ) ).toHaveAttribute( 'data-icon', icon );
		await expect( actionIcon( label ) ).toHaveAttribute( 'aria-hidden', 'true' );
		await expect( actionIcon( label ) ).toHaveCSS(
			'mask-image',
			/data:image\/svg\+xml/
		);
	}

	await generalPanel
		.getByRole( 'button', { name: 'Add part to this argument' } )
		.click();

	for ( const [ label, icon ] of [
		[ 'Move part up', 'arrow-up' ],
		[ 'Move part down', 'arrow-down' ],
		[ 'Remove part', 'trash' ],
	] ) {
		const icons = actionIcon( label );
		const iconCount = await icons.count();

		expect( iconCount ).toBeGreaterThan( 0 );
		for ( let index = 0; index < iconCount; index++ ) {
			const iconElement = icons.nth( index );
			await expect( iconElement ).toHaveAttribute( 'data-icon', icon );
			await expect( iconElement ).toHaveAttribute( 'aria-hidden', 'true' );
			await expect( iconElement ).toHaveCSS(
				'mask-image',
				/data:image\\/svg\\+xml/
			);
		}
	}

	await generalPanel
		.getByRole( 'button', { name: 'Add pattern argument' } )
		.click();
	await expect( generalPanel.locator( '.otp-app__pattern-action' ) ).toHaveCount( 17 );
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


test( 'reset confirmation preserves staged-reset semantics and narrow layouts', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );

	await adminApp.locator( '#otp-tab-login-register' ).click();
	await adminApp.getByLabel( 'Enable new account registration' ).click();
	await expect( adminApp.locator( '.otp-app__save-status' ) ).toContainText(
		'You have unsaved changes.'
	);
	await expect( adminApp.locator( '.otp-app__save-status' ) ).toHaveAttribute(
		'role',
		'status'
	);

	await adminApp.locator( '#otp-tab-advanced' ).click();
	await adminApp.getByRole( 'button', { name: 'Reset this tab' } ).click();
	await expect( page.getByRole( 'dialog' ) ).toBeHidden();

	await adminApp.getByRole( 'button', { name: 'Reset all' } ).click();

	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await expect( dialog.locator( 'button [data-icon]' ) ).toHaveCount( 0 );
	await expect( dialog ).toContainText(
		'Your changes will remain unsaved until you choose Save settings.'
	);
	await page.keyboard.press( 'Escape' );
	await expect( dialog ).toBeHidden();

	await page.setViewportSize( { width: 768, height: 844 } );
	await expect( adminApp.locator( '.otp-app__mobile-back' ) ).toBeVisible();
	await adminApp.locator( '.otp-app__mobile-back' ).click();

	for ( const width of [ 1440, 1280, 768, 390, 360 ] ) {
		await page.setViewportSize( { width, height: 844 } );
		if (
			width <= 782 &&
			( await adminApp.locator( '.otp-app__mobile-back' ).isVisible() )
		) {
			await adminApp.locator( '.otp-app__mobile-back' ).click();
		}
		await adminApp.locator( '#otp-tab-styles' ).click();
		if ( width <= 782 ) {
			await expect(
				adminApp.locator( '.otp-app__mobile-back' )
			).toBeVisible();
		} else {
			await expect(
				adminApp.locator( '.otp-app__mobile-back' )
			).toBeHidden();
		}
		const hasHorizontalOverflow = await adminApp.evaluate(
			( element ) => element.scrollWidth > element.clientWidth
		);
		expect(
			hasHorizontalOverflow,
			`Unexpected horizontal overflow at ${ width }px`
		).toBeFalsy();
		if ( width <= 782 ) {
			await adminApp.locator( '.otp-app__mobile-back' ).click();
		}
	}
} );


test( 'supports keyboard navigation and returns focus to the selected tab', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	const dashboardTab = adminApp.getByRole( 'tab', { name: 'Dashboard' } );
	const generalTab = adminApp.getByRole( 'tab', { name: 'General' } );
	const advancedTab = adminApp.getByRole( 'tab', { name: 'Advanced' } );

	await dashboardTab.focus();
	await page.keyboard.press( 'ArrowDown' );
	await expect( generalTab ).toHaveAttribute( 'aria-selected', 'true' );
	await expect( generalTab ).toBeFocused();
	await expect( generalTab ).toHaveCSS( 'outline-style', 'solid' );

	await page.keyboard.press( 'End' );
	await expect( advancedTab ).toHaveAttribute( 'aria-selected', 'true' );
	await expect( advancedTab ).toBeFocused();

	await page.keyboard.press( 'Home' );
	await expect( dashboardTab ).toHaveAttribute( 'aria-selected', 'true' );
	await expect( dashboardTab ).toBeFocused();
} );


test( 'groups registration and delivery controls in their related tabs', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );

	await adminApp.locator( '#otp-tab-general' ).click();
	const generalPanel = adminApp.locator( '#otp-panel-general' );
	await expect( generalPanel.locator( '#provider-auth-model' ) ).toBeVisible();
	await expect( generalPanel.locator( '#send-voice-logic' ) ).toHaveCount( 0 );
	await expect( generalPanel.locator( '#smart-sms-logic' ) ).toHaveCount( 0 );

	await adminApp.locator( '#otp-tab-login-register' ).click();
	const loginPanel = adminApp.locator( '#otp-panel-login-register' );
	await expect(
		loginPanel.getByRole( 'button', { name: 'Add custom field' } )
	).toBeVisible();
	await expect( loginPanel.locator( '#redirect-page-id' ) ).toBeVisible();
	await expect( loginPanel.locator( '#fallback-bale' ) ).toHaveCount( 0 );
	await expect( loginPanel.locator( '#fallback-voice' ) ).toHaveCount( 0 );
	await expect( loginPanel.locator( '#webhook-enabled' ) ).toHaveCount( 0 );

	await adminApp.locator( '#otp-tab-otp-settings' ).click();
	const otpPanel = adminApp.locator( '#otp-panel-otp-settings' );
	for ( const controlId of [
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
} );

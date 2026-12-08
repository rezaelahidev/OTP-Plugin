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
		page.waitForURL(
			( url ) => url.pathname.includes( '/wp-admin/' ),
			{ waitUntil: 'domcontentloaded' }
		),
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
		'otp-sender-mode',
		'fallback-bale',
		'fallback-voice',
	] ) {
		await expect( otpPanel.locator( `#${ controlId }` ) ).toBeVisible();
	}
	await otpPanel.locator( '#otp-sender-mode' ).selectOption( 'specific' );
	await expect( otpPanel.locator( '#otp-sender-line' ) ).toBeVisible();

	await otpPanel.locator( '#otp-sender-mode' ).selectOption( 'smart' );
	const smartLineIds = [
		'#otp-smart-backup-line-1',
		'#otp-smart-backup-line-2',
		'#otp-smart-backup-line-3',
	];
	for ( const selector of smartLineIds ) {
		await expect( otpPanel.locator( selector ) ).toBeVisible();
	}

	for ( const viewport of [
		{ width: 1280, height: 900 },
		{ width: 900, height: 900 },
		{ width: 390, height: 844 },
	] ) {
		await page.setViewportSize( viewport );
		const fieldRects = await Promise.all(
			smartLineIds.map( ( selector ) =>
				otpPanel.locator( selector ).evaluate( ( input ) => {
					const field = input.closest( '.otp-app__field' );
					const rect = field?.getBoundingClientRect();
					return rect
						? { x: rect.x, y: rect.y, width: rect.width }
						: null;
				} )
			)
		);
		expect( fieldRects.every( Boolean ) ).toBe( true );
		const rows = fieldRects as Array< { x: number; y: number; width: number } >;
		expect( rows[ 0 ].x ).toBeCloseTo( rows[ 1 ].x, 0 );
		expect( rows[ 1 ].x ).toBeCloseTo( rows[ 2 ].x, 0 );
		expect( rows[ 0 ].width ).toBeCloseTo( rows[ 1 ].width, 0 );
		expect( rows[ 1 ].width ).toBeCloseTo( rows[ 2 ].width, 0 );
		expect( rows[ 0 ].y ).toBeLessThan( rows[ 1 ].y );
		expect( rows[ 1 ].y ).toBeLessThan( rows[ 2 ].y );
	}
	await page.setViewportSize( { width: 1280, height: 900 } );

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

test( 'unified sender mode reveals the approved-pattern provider configuration', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-otp-settings' ).click();
	await adminApp.locator( '#otp-sender-mode' ).selectOption( 'service' );
	await adminApp.locator( '#otp-tab-general' ).click();

	const providerCard = adminApp
		.locator( '#otp-panel-general .otp-app__card' )
		.filter( { hasText: 'OTP delivery provider' } );
	await expect( providerCard.locator( '#provider-pattern-body-id' ) ).toBeVisible();
	await expect( providerCard.locator( '#provider-delivery-method' ) ).toHaveCount( 0 );
	await expect( providerCard.locator( '.otp-app__description-list' ).last().locator( 'li' ) ).toHaveCount( 2 );
} );

test( 'pattern arguments and registration custom fields share the repeatable field template', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-otp-settings' ).click();
	await adminApp.locator( '#otp-sender-mode' ).selectOption( 'service' );
	await adminApp.locator( '#otp-tab-general' ).click();

	const patternArgument = adminApp.locator(
		'#otp-panel-general fieldset.otp-app__repeatable'
	);
	await expect( patternArgument ).toHaveCount( 1 );
	await expect( patternArgument.locator( 'legend' ) ).toHaveText(
		'Pattern argument 1'
	);

	await adminApp.locator( '#otp-tab-login-register' ).click();
	const loginPanel = adminApp.locator( '#otp-panel-login-register' );
	await loginPanel.getByRole( 'button', { name: 'Add custom field' } ).click();

	const customField = loginPanel.locator(
		'fieldset.otp-app__repeatable'
	);
	await expect( customField ).toHaveCount( 1 );
	await expect( customField.locator( 'legend' ) ).toHaveText(
		'Custom field 1'
	);
	await expect( patternArgument ).toHaveClass( /otp-app__repeatable/ );
	await expect( customField ).toHaveClass( /otp-app__repeatable/ );
} );

test( 'save prevents duplicate requests and retains the draft after failure', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-otp-settings' ).click();
	const senderMode = adminApp.locator( '#otp-sender-mode' );
	await senderMode.selectOption( 'specific' );
	await adminApp.locator( '#otp-sender-line' ).fill( '50004001' );
	await expect( senderMode ).toHaveValue( 'specific' );

	let successfulRequests = 0;
	await page.route(
		'**/wp-json/melipayamak-otp/v1/settings',
		async ( route ) => {
			successfulRequests += 1;
			await new Promise( ( resolve ) => setTimeout( resolve, 300 ) );
			const payload = route.request().postDataJSON() as Record<
				string,
				unknown
			>;
			const normalized = { ...payload };
			delete normalized.credential_updates;
			delete normalized.clear_profiles;
			await route.fulfill( {
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify( normalized ),
			} );
		}
	);

	const saveButton = adminApp.locator( '.otp-app__save-button' );
	await page.evaluate( () => {
		const button = document.querySelector(
			'.otp-app__save-button'
		) as HTMLButtonElement | null;
		button?.dispatchEvent(
			new MouseEvent( 'click', {
				bubbles: true,
				cancelable: true,
				view: window,
			} )
		);
		button?.dispatchEvent(
			new MouseEvent( 'click', {
				bubbles: true,
				cancelable: true,
				view: window,
			} )
		);
	} );

	await expect( saveButton ).toBeDisabled();
	await expect.poll( () => successfulRequests ).toBe( 1 );
	await expect(
		adminApp
			.locator( '.otp-app__save-notice' )
			.filter( { hasText: 'Settings saved.' } )
	).toBeVisible();
	await expect( saveButton ).toBeDisabled();

	await senderMode.selectOption( 'unconfigured' );
	await expect( senderMode ).toHaveValue( 'unconfigured' );
	await expect( adminApp.locator( '.otp-app__save-notice' ) ).toHaveCount( 0 );
	await page.unroute( '**/wp-json/melipayamak-otp/v1/settings' );
	await page.route(
		'**/wp-json/melipayamak-otp/v1/settings',
		async ( route ) => {
			await route.fulfill( {
				status: 500,
				contentType: 'application/json',
				body: JSON.stringify( {
					code: 'otp_settings_save_failed',
					message: 'Simulated persistence failure.',
					data: { status: 500 },
				} ),
			} );
		}
	);

	await saveButton.click();
	await expect(
		adminApp
			.locator( '.otp-app__save-notice' )
			.filter( { hasText: 'Simulated persistence failure.' } )
	).toBeVisible();
	await expect( senderMode ).toHaveValue( 'unconfigured' );
	await expect( saveButton ).toBeEnabled();
} );

test( 'reset this tab immediately and confirm reset all without saving', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-otp-settings' ).click();

	const senderMode = adminApp.locator( '#otp-sender-mode' );
	await senderMode.selectOption( 'smart' );
	await expect( senderMode ).toHaveValue( 'smart' );
	await adminApp.locator( '#otp-smart-backup-line-1' ).fill( '50004001' );

	// Establish a persisted non-default state without writing to the wp-env database.
	await page.route(
		'**/wp-json/melipayamak-otp/v1/settings',
		async ( route ) => {
			const payload = route.request().postDataJSON() as Record<
				string,
				unknown
			>;
			const normalized = { ...payload };
			delete normalized.credential_updates;
			delete normalized.clear_profiles;
			await route.fulfill( {
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify( normalized ),
			} );
		}
	);
	const saveButton = adminApp.locator( '.otp-app__save-button' );
	await saveButton.click();
	await expect( saveButton ).toBeDisabled();
	await expect( adminApp.locator( '.otp-app__save-notice' ) ).toBeVisible();
	await page.unroute( '**/wp-json/melipayamak-otp/v1/settings' );

	const saveRequests: string[] = [];
	page.on( 'request', ( request ) => {
		if (
			request.method() === 'POST' &&
			new URL( request.url() ).pathname.endsWith(
				'/wp-json/melipayamak-otp/v1/settings'
			)
		) {
			saveRequests.push( request.url() );
		}
	} );

	// Reset This Tab is an immediate, draft-only action; it must not open a modal.
	const resetTabTrigger = adminApp.getByRole( 'button', {
		name: 'Reset this tab',
	} );
	await resetTabTrigger.click();
	await page.mouse.move( 0, 0 );
	await expect( resetTabTrigger ).toHaveClass( /otp-app__button--danger/ );
	await expect( resetTabTrigger ).toHaveCSS(
		'color',
		'rgb(167, 50, 50)'
	);
	await expect( page.getByRole( 'dialog' ) ).toHaveCount( 0 );

	await expect( senderMode ).toHaveValue( 'unconfigured' );
	await expect( saveButton ).toBeEnabled();
	expect( saveRequests ).toHaveLength( 0 );

	await senderMode.selectOption( 'voice' );
	await expect( senderMode ).toHaveValue( 'voice' );

	const resetAllTrigger = adminApp.getByRole( 'button', {
		name: 'Reset all',
	} );
	const dialog = page.getByRole( 'dialog' );
	await resetAllTrigger.click();
	await expect( dialog ).toBeVisible();
	await expect(
		dialog.locator( '.otp-app__reset-modal-icon--refresh-alert' )
	).toBeVisible();

	const cancelButton = dialog.getByRole( 'button', { name: 'Cancel' } );
	const confirmButton = dialog.getByRole( 'button', { name: 'Reset all' } );
	await expect( cancelButton ).toHaveClass( /otp-app__button--neutral/ );
	await expect( confirmButton ).toHaveClass( /otp-app__button--danger/ );
	await expect( cancelButton ).toHaveCSS(
		'color',
		'rgb(94, 97, 104)'
	);
	await expect( confirmButton ).toHaveCSS(
		'color',
		'rgb(167, 50, 50)'
	);

	await cancelButton.click();
	await expect( dialog ).toHaveCount( 0 );
	await expect( senderMode ).toHaveValue( 'voice' );

	await resetAllTrigger.click();
	await dialog.getByRole( 'button', { name: 'Reset all' } ).click();
	await expect( dialog ).toHaveCount( 0 );
	await expect( senderMode ).toHaveValue( 'unconfigured' );
	await expect( saveButton ).toBeEnabled();
	expect( saveRequests ).toHaveLength( 0 );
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

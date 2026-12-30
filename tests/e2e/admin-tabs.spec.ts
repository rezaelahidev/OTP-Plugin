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
	'security',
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

function isLogsRestUrl( url: URL ): boolean {
	const logsRoute = '/melipayamak-otp/v1/logs';

	return url.origin === baseUrl.origin && (
		url.pathname === '/wp-json' + logsRoute ||
		url.searchParams.get( 'rest_route' ) === logsRoute
	);
}

async function overrideWordPressSiteLocale(
	page: import( '@playwright/test' ).Page,
	locale: string
) {
	await page.route(
		'**/wp-admin/admin.php?page=melipayamak-otp',
		async ( route ) => {
			const response = await route.fetch();
			const html = await response.text();
			const localizedHtml = html.replace(
				/"siteLocale":"[^"]+"/,
				`"siteLocale":"${ locale }"`
			);
			expect( localizedHtml ).toContain( `"siteLocale":"${ locale }"` );
			await route.fulfill( { response, body: localizedHtml } );
		}
	);
}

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

test( 'selecting each admin tab displays its matching panel', async ( { page } ) => {
	test.setTimeout( 60000 );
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
} );

test( 'Registration and security controls live in the Security tab', async ( { page } ) => {
	const adminApp = await openAdminSettings( page );
	const login = adminApp.locator( '#otp-panel-login-register' );
	const security = adminApp.locator( '#otp-panel-security' );

	await adminApp.locator( '#otp-tab-login-register' ).click();
	await expect( login.locator( '#default-role' ) ).toHaveCount( 0 );
	await expect( login.locator( '#max-failed-attempts' ) ).toHaveCount( 0 );
	await expect( login.locator( '#lockout-minutes' ) ).toHaveCount( 0 );

	await adminApp.locator( '#otp-tab-security' ).click();
	await expect( security.locator( '#default-role' ) ).toBeVisible();
	await expect( security.locator( '#max-failed-attempts' ) ).toBeVisible();
	await expect( security.locator( '#lockout-minutes' ) ).toBeVisible();
	await expect( security.locator( '.otp-divider__label' ) ).toContainText( 'Registration and security' );
} );

test( 'Dashboard keeps its four account metrics in individually labelled divider cards', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	const dashboard = adminApp.locator( '#otp-panel-dashboard' );

	await expect( dashboard.locator( '.otp-app__card' ) ).toHaveCount( 4 );
	await expect( dashboard.locator( '.otp-divider__label' ) ).toHaveText( [
		'MeliPayamak connection',
		'Dedicated sender numbers',
		'SMS messages sent today',
		'Account balance',
	] );
} );

test( 'Styles tab exposes color picker and template controls', async ( { page } ) => {
	test.setTimeout( 90000 );
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-styles' ).click();
	const styleControlIds = [
		'authentication-template',
		'logo-enabled',
		'logo-alignment',
		'site-name-position',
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

	const colorControlIds = [
		'style-background-color',
		'style-text-color',
		'style-accent-color',
		'style-border-color',
	];

	for ( const colorControlId of colorControlIds ) {
		const trigger = adminApp.locator( `#${ colorControlId }` );
		await expect( trigger ).toHaveAttribute( 'aria-expanded', 'false' );
		await trigger.click();
		await expect( trigger ).toHaveAttribute( 'aria-expanded', 'true' );
		const picker = page.locator( `#${ colorControlId }-picker` );
		await expect( picker ).toBeVisible();
		const popoverSurface = page.locator(
			'.otp-app__color-popover .components-popover__content'
		);
		await expect( popoverSurface ).toHaveCSS(
			'background-color',
			'rgb(255, 255, 255)'
		);
		await expect( popoverSurface ).toHaveCSS( 'border-radius', '5px' );
		await expect( popoverSurface ).not.toHaveCSS( 'box-shadow', 'none' );
		const popoverTokens = await page
			.locator( '.otp-app__color-popover' )
			.evaluate( ( element ) => {
				const styles = getComputedStyle( element );
				return {
					brand: styles.getPropertyValue( '--mp-brand-500' ).trim(),
					spacing: styles.getPropertyValue( '--mp-space-4' ).trim(),
					surface: styles.getPropertyValue( '--mp-neutral-0' ).trim(),
					shadow: styles.getPropertyValue( '--mp-shadow-floating' ).trim(),
				};
			} );
		expect( popoverTokens ).toEqual( {
			brand: '#6ac847',
			spacing: '15px',
			surface: '#fff',
			shadow: '0 10px 50px rgba(28, 76, 156, .15)',
		} );
		await expect( page.locator( '.otp-app__color-popover' ) ).toHaveCSS(
			'font-family',
			/Melipayamak OTP IRANSans/
		);
		const colorFields = adminApp.locator( '.otp-app__template-grid.col-2' );
		await expect( colorFields ).toHaveCSS( 'display', 'grid' );
		const colorFieldColumns = await colorFields.evaluate(
			( element ) => getComputedStyle( element ).gridTemplateColumns
		);
		await expect( colorFieldColumns.split( ' ' ) ).toHaveLength( 2 );
		const swatches = picker.locator( '.otp-app__color-swatches' );
		await expect( swatches ).toHaveCSS( 'display', 'grid' );
		await expect( swatches.locator( '.otp-app__color-option' ) ).toHaveCount( 12 );
		const paletteColumns = await swatches.evaluate(
			( element ) => getComputedStyle( element ).gridTemplateColumns
		);
		await expect( paletteColumns.split( ' ' ) ).toHaveLength( 4 );
		const firstSwatch = swatches.locator( '.otp-app__color-option' ).first();
		await expect( firstSwatch ).toHaveCSS( 'min-height', '44px' );
		await trigger.focus();
		for ( let attempt = 0; attempt < 20; attempt++ ) {
			if ( await firstSwatch.evaluate( ( element ) => document.activeElement === element ) ) {
				break;
			}
			await page.keyboard.press( 'Tab' );
		}
		await expect( firstSwatch ).toBeFocused();
		await expect( firstSwatch ).toHaveCSS( 'outline-style', 'solid' );
		const customColorButton = picker.getByRole( 'button', { name: 'Custom color' } );
		await customColorButton.focus();
		await customColorButton.press( 'Enter' );
		await expect( picker.locator( '.components-color-picker' ) ).toBeVisible();
		const customEditor = picker.locator( '.otp-app__color-custom-editor' );
		await expect( customEditor.locator( '.react-colorful' ) ).toBeVisible();
		const editorBox = await customEditor.boundingBox();
		if ( ! editorBox ) {
			throw new Error( 'The custom color editor must have a measurable layout.' );
		}
		expect( editorBox.width ).toBeGreaterThan( 200 );
		expect( editorBox.x ).toBeGreaterThanOrEqual( 0 );
		expect( editorBox.x + editorBox.width ).toBeLessThanOrEqual(
			( await page.evaluate( () => window.innerWidth ) ) + 1
		);
		await page.keyboard.press( 'Escape' );
		await expect( trigger ).toHaveAttribute( 'aria-expanded', 'false' );
	}

	const initialViewport = page.viewportSize();
	const templateSelector = adminApp.locator( '#authentication-template' );
	await expect( templateSelector.getByRole( 'radio' ) ).toHaveCount( 5 );
	await expect( templateSelector.locator( '.otp-app__template-preview' ) ).toHaveCount( 5 );
	await expect( templateSelector.locator( '.otp-app__template-grid' ) ).toHaveCSS( 'display', 'grid' );
	await expect(
		templateSelector.getByRole( 'radio', { name: 'Basic' } )
	).toBeChecked();
	const tapsiTemplate = templateSelector.getByRole( 'radio', { name: 'Tapsi-inspired' } );
	await tapsiTemplate.focus();
	await page.keyboard.press( 'Space' );
	await expect( tapsiTemplate ).toBeChecked();
	await templateSelector.locator( 'label[for="authentication-template-snapp"]' ).click();
	await expect(
		templateSelector.getByRole( 'radio', { name: 'Snapp-inspired' } )
	).toBeChecked();
	await templateSelector.locator( 'label[for="authentication-template-occasion"]' ).click();
	await expect(
		templateSelector.getByRole( 'radio', { name: 'Occasion-based (Yalda)' } )
	).toBeChecked();
	await templateSelector.locator( 'label[for="authentication-template-basic"]' ).click();

	await page.setViewportSize( { width: 700, height: 900 } );
	await expect( templateSelector.locator( '.otp-app__template-grid' ) ).toHaveCSS( 'grid-template-columns', /\d+px\s+\d+px/ );
	await page.setViewportSize( { width: 390, height: 844 } );
	await expect( templateSelector.locator( '.otp-app__template-grid' ) ).toHaveCSS( 'grid-template-columns', /^\d+px$/ );
	await page.setViewportSize( initialViewport ?? { width: 1280, height: 900 } );

	const logoAlignment = adminApp.locator( '#logo-alignment' );
	await expect( logoAlignment.getByRole( 'radio' ) ).toHaveCount( 3 );
	await expect( logoAlignment.getByRole( 'radio', { name: 'Center' } ) ).toBeChecked();
	await logoAlignment.getByRole( 'radio', { name: 'Left' } ).check();

	await logoAlignment.getByRole( 'radio', { name: 'Left' } ).focus();
	await page.keyboard.press( 'ArrowRight' );
	await expect( logoAlignment.getByRole( 'radio', { name: 'Center' } ) ).toBeChecked();
	await page.keyboard.press( 'ArrowRight' );
	await expect( logoAlignment.getByRole( 'radio', { name: 'Right' } ) ).toBeChecked();

	const siteNamePosition = adminApp.locator( '#site-name-position' );
	await expect( siteNamePosition.getByRole( 'radio' ) ).toHaveCount( 4 );
	await expect( siteNamePosition.getByRole( 'radio', { name: 'After logo' } ) ).toBeChecked();
	await siteNamePosition.getByRole( 'radio', { name: 'Above logo' } ).check();

	await siteNamePosition.getByRole( 'radio', { name: 'After logo' } ).focus();
	await page.keyboard.press( 'ArrowRight' );
	await expect( siteNamePosition.getByRole( 'radio', { name: 'Above logo' } ) ).toBeChecked();

	const formAlignment = adminApp.locator( '#style-alignment' );
	await expect( formAlignment.getByRole( 'radio' ) ).toHaveCount( 3 );
	await formAlignment.getByRole( 'radio', { name: 'Center' } ).focus();
	await page.keyboard.press( 'ArrowRight' );
	await expect( formAlignment.getByRole( 'radio', { name: 'Right' } ) ).toBeChecked();
	await formAlignment.getByRole( 'radio', { name: 'Center' } ).check();

	await expect( adminApp.locator( '#copyright-text' ) ).toHaveAttribute( 'maxlength', '250' );
	const contentWidth = adminApp.locator( '#style-content-width' );
	const borderRadius = adminApp.locator( '#style-border-radius' );
	await expect(
		contentWidth.locator( '.otp-app__number-special' )
	).toHaveAttribute( 'aria-pressed', 'true' );
	await expect(
		borderRadius.locator( '.otp-app__number-special' )
	).toHaveAttribute( 'aria-pressed', 'true' );
	await expect(
		contentWidth.locator( '.otp-app__number-special' )
	).toHaveText( 'Use template width' );
	await expect(
		borderRadius.locator( '.otp-app__number-special' )
	).toHaveText( 'Use template default radius' );

	await contentWidth.locator( '.otp-app__number-special' ).click();
	await expect(
		contentWidth.locator( 'input[type="range"]' )
	).toBeVisible();
	await expect(
		contentWidth.locator( 'input[type="number"]' )
	).toHaveAttribute( 'min', '280' );
	await contentWidth.locator( '.otp-app__number-special' ).click();
	await expect(
		contentWidth.locator( '.otp-app__number-special' )
	).toHaveAttribute( 'aria-pressed', 'true' );

	await borderRadius.locator( '.otp-app__number-special' ).click();
	await expect(
		borderRadius.locator( 'input[type="range"]' )
	).toBeVisible();
	await expect(
		borderRadius.locator( 'input[type="number"]' )
	).toHaveAttribute( 'min', '0' );

	for ( const rangeId of [ 'style-spacing', 'style-font-size' ] ) {
		await expect(
			adminApp.locator( `#${ rangeId } input[type="range"]` )
		).toBeVisible();
		await expect(
			adminApp.locator( `#${ rangeId } input[type="number"]` )
		).toBeVisible();
	}

	const alignment = adminApp.locator( '#style-alignment' );
	await expect( alignment.getByRole( 'radio' ) ).toHaveCount( 3 );
	await expect(
		alignment.getByRole( 'radio', { name: 'Center' } )
	).toBeChecked();
	await alignment.getByRole( 'radio', { name: 'Left' } ).check();
	await expect(
		alignment.getByRole( 'radio', { name: 'Left' } )
	).toBeChecked();
	const rightAlignment = alignment.getByRole( 'radio', { name: 'Right' } );
	await rightAlignment.focus();
	await page.keyboard.press( 'Space' );
	await expect( rightAlignment ).toBeChecked();
} );

test( 'Login/Register and OTP settings expose active and gated controls', async ( { page } ) => {
	test.setTimeout( 60000 );
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-login-register' ).click();
	const loginPanel = adminApp.locator( '#otp-panel-login-register' );
	await expect( loginPanel.locator( '#redirect-page-id' ) ).toBeVisible();
	await adminApp.locator( '#otp-tab-otp-settings' ).click();
	const otpPanel = adminApp.locator( '#otp-panel-otp-settings' );
	await expect( otpPanel.locator( '#fallback-bale' ) ).toBeVisible();
	await expect( otpPanel.locator( '#fallback-voice' ) ).toHaveCount( 0 );
	const voiceFallbackCompatibility = await adminApp.evaluate( () => {
		const adminWindow = window as Window & {
			melipayamakOtpAdmin?: {
				bootstrap?: {
					settings?: {
						login_register?: {
							fallback_voice_enabled?: unknown;
						};
					};
				};
			};
		};
		const loginSettings =
			adminWindow.melipayamakOtpAdmin?.bootstrap?.settings?.login_register;

		return {
			hasStoredOption:
				loginSettings !== undefined &&
				Object.prototype.hasOwnProperty.call(
					loginSettings,
					'fallback_voice_enabled'
				),
			valueType: typeof loginSettings?.fallback_voice_enabled,
		};
	} );
	expect( voiceFallbackCompatibility ).toEqual( {
		hasStoredOption: true,
		valueType: 'boolean',
	} );
	const fallbackCard = otpPanel
		.locator( '.otp-app__card' )
		.filter( {
			has: otpPanel.getByRole( 'heading', { name: 'Fallback methods' } ),
		} );
	await expect(
		fallbackCard.locator( '.otp-app__card-overlay' )
	).toHaveText( 'Coming soon' );
	await expect(
		fallbackCard.locator( '.otp-app__card-body' )
	).toHaveAttribute( 'inert', '' );
	await expect(
		fallbackCard.locator( '.otp-app__card-body' )
	).toHaveAttribute( 'aria-hidden', 'true' );
	await expect( fallbackCard ).toHaveAttribute( 'aria-disabled', 'true' );
	await expect(
		fallbackCard.locator( '[role="status"]' )
	).toHaveText( 'Coming soon' );
	await expect(
		fallbackCard.locator( '[role="status"]' )
	).toHaveAttribute( 'aria-live', 'polite' );
	const baleToggle = fallbackCard.locator( '#fallback-bale' );
	const initialBaleValue = await baleToggle.isChecked();
	const baleToggleBox = await baleToggle.boundingBox();
	expect( baleToggleBox ).not.toBeNull();
	if ( baleToggleBox ) {
		await page.mouse.click(
			baleToggleBox.x + baleToggleBox.width / 2,
			baleToggleBox.y + baleToggleBox.height / 2
		);
	}
	await expect( baleToggle ).toBeChecked( { checked: initialBaleValue } );
	await baleToggle.focus();
	await expect( baleToggle ).not.toBeFocused();
} );

test( 'Advanced webhook controls remain gated and responsive', async ( { page } ) => {
	test.setTimeout( 60000 );
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-advanced' ).click();
	const advancedPanel = adminApp.locator( '#otp-panel-advanced' );
	await expect( advancedPanel.locator( '#webhook-enabled' ) ).toBeVisible();
	const webhookCard = advancedPanel
		.locator( '.otp-app__card' )
		.filter( { hasText: 'Webhook' } );
	await expect(
		webhookCard.locator( '.otp-app__card-overlay' )
	).toHaveText( 'Coming soon' );
	await expect(
		webhookCard.locator( '.otp-app__card-body' )
	).toHaveAttribute( 'inert', '' );
	await expect(
		webhookCard.locator( '.otp-app__card-body' )
	).toHaveAttribute( 'aria-hidden', 'true' );
	await expect( webhookCard ).toHaveAttribute( 'aria-disabled', 'true' );
	await expect(
		webhookCard.locator( '[role="status"]' )
	).toHaveText( 'Coming soon' );
	await expect(
		webhookCard.locator( '[role="status"]' )
	).toHaveAttribute( 'aria-live', 'polite' );

	const webhookToggle = webhookCard.locator( '#webhook-enabled' );
	const initialWebhookValue = await webhookToggle.isChecked();
	for ( const viewport of [
		{ width: 1280, height: 900 },
		{ width: 390, height: 844 },
	] ) {
		await page.setViewportSize( viewport );
		for ( const direction of [ 'ltr', 'rtl' ] ) {
			await adminApp.evaluate( ( element, dir ) => {
				element.setAttribute( 'dir', dir );
			}, direction );
			const cardBox = await webhookCard.boundingBox();
			const overlayBox = await webhookCard
				.locator( '.otp-app__card-overlay' )
				.boundingBox();
			const labelBox = await webhookCard
				.locator( '.otp-app__card-overlay-label' )
				.boundingBox();
			expect( cardBox ).not.toBeNull();
			expect( overlayBox ).not.toBeNull();
			expect( labelBox ).not.toBeNull();
			if ( cardBox && overlayBox && labelBox ) {
				expect(
					Math.abs( overlayBox.x - cardBox.x )
				).toBeLessThanOrEqual( 2 );
				expect(
					Math.abs( overlayBox.y - cardBox.y )
				).toBeLessThanOrEqual( 2 );
				expect(
					Math.abs( overlayBox.width - cardBox.width )
				).toBeLessThanOrEqual( 2 );
				expect(
					Math.abs( overlayBox.height - cardBox.height )
				).toBeLessThanOrEqual( 2 );
				expect(
					labelBox.x + labelBox.width / 2
				).toBeCloseTo( overlayBox.x + overlayBox.width / 2, 0 );
				expect(
					labelBox.y + labelBox.height / 2
				).toBeCloseTo( overlayBox.y + overlayBox.height / 2, 0 );
				expect( labelBox.x ).toBeGreaterThanOrEqual( overlayBox.x );
				expect(
					labelBox.x + labelBox.width
				).toBeLessThanOrEqual( overlayBox.x + overlayBox.width );
			}
		}
	}

	await page.setViewportSize( { width: 1280, height: 900 } );
	await adminApp.evaluate( ( element ) => {
		element.setAttribute( 'dir', 'ltr' );
	} );
	const toggleBox = await webhookToggle.boundingBox();
	expect( toggleBox ).not.toBeNull();
	if ( toggleBox ) {
		await page.mouse.click(
			toggleBox.x + toggleBox.width / 2,
			toggleBox.y + toggleBox.height / 2
		);
	}
	await expect( webhookToggle ).toBeChecked( {
		checked: initialWebhookValue,
	} );
	await webhookToggle.focus();
	await expect( webhookToggle ).not.toBeFocused();
} );

test( 'General sender mode controls preserve layout across viewports', async ( { page } ) => {
	test.setTimeout( 60000 );
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-general' ).click();
	const generalPanel = adminApp.locator( '#otp-panel-general' );
	const senderMode = generalPanel.locator( '#general-sender-mode' );
	await senderMode.selectOption( 'specific' );
	await expect( generalPanel.locator( '#general-sender-line' ) ).toBeVisible();
	await expect( generalPanel.locator( '#specific-custom-message' ) ).toBeVisible();
	const insertCodeButton = generalPanel.getByRole( 'button', { name: 'Insert verification code' } );
	await expect( insertCodeButton ).toBeVisible();
	await expect( insertCodeButton ).toHaveCSS( 'background-color', 'rgb(106, 200, 71)' );
	await expect( insertCodeButton.locator( '..' ) ).toHaveCSS( 'margin-block-start', '12px' );

	await senderMode.selectOption( 'smart' );
	const smartLineIds = [
		'#general-smart-backup-line-1',
		'#general-smart-backup-line-2',
		'#general-smart-backup-line-3',
	];
	for ( const selector of smartLineIds ) {
		await expect( generalPanel.locator( selector ) ).toBeVisible();
	}

	for ( const viewport of [
		{ width: 1280, height: 900 },
		{ width: 900, height: 900 },
		{ width: 390, height: 844 },
	] ) {
		await page.setViewportSize( viewport );
		const fieldRects = await Promise.all(
			smartLineIds.map( ( selector ) =>
				generalPanel.locator( selector ).evaluate( ( input ) => {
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
} );

test( 'Advanced panel layout and Test tab controls are available', async ( { page } ) => {
	test.setTimeout( 60000 );
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-advanced' ).click();
	const advancedPanel = adminApp.locator( '#otp-panel-advanced' );
	await expect( advancedPanel.locator( '#webhook-enabled' ) ).toBeVisible();
	await expect( advancedPanel.locator( '#redirect-page-id' ) ).toHaveCount( 0 );
	const customFieldsCard = advancedPanel
		.locator( '.otp-app__card' )
		.filter( { hasText: 'Custom fields' } );
	await expect( customFieldsCard ).toBeVisible();
	await expect(
		customFieldsCard.getByRole( 'button', { name: 'Add custom field' } )
	).toBeVisible();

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

	await customFieldsCard.getByRole( 'button', { name: 'Add custom field' } ).click();
	await expect( customFieldsCard.locator( '#custom-field-0-label' ) ).toBeVisible();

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
	await adminApp.locator( '#otp-tab-general' ).click();
	await adminApp.locator( '#general-sender-mode' ).selectOption( 'service' );

	const senderCard = adminApp
		.locator( '#otp-panel-general .otp-app__card' )
		.filter( { hasText: 'Sender mode' } );
	await expect( senderCard.locator( '#general-pattern-body-id' ) ).toBeVisible();
	await expect( adminApp.locator( '#provider-delivery-method' ) ).toHaveCount( 0 );
} );

test( 'pattern arguments and registration custom fields share the repeatable field template', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-general' ).click();
	await adminApp.locator( '#general-sender-mode' ).selectOption( 'service' );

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
	await adminApp.locator( '#otp-tab-general' ).click();
	const saveButton = adminApp.locator( '.otp-app__save-button' );
	await expect( saveButton ).toBeDisabled();
	await expect( saveButton ).toHaveClass( /is-clean/ );

	const senderMode = adminApp.locator( '#general-sender-mode' );
	await senderMode.selectOption( 'specific' );
	await adminApp.locator( '#general-sender-line' ).fill( '50004001' );
	await expect( senderMode ).toHaveValue( 'specific' );
	await expect( saveButton ).toBeEnabled();
	await expect( saveButton ).toHaveClass( /is-dirty/ );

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
			expect( payload ).not.toHaveProperty( 'clear_profiles' );
			const normalized = { ...payload };
			delete normalized.credential_updates;
			await route.fulfill( {
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify( normalized ),
			} );
		}
	);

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
			.locator( '.otp-app__save-feedback' )
			.filter( { hasText: 'Settings saved.' } )
	).toBeVisible();
	await expect( saveButton ).toBeDisabled();
	await expect( saveButton ).toHaveClass( /is-clean/ );

	await senderMode.selectOption( 'unconfigured' );
	await expect( senderMode ).toHaveValue( 'unconfigured' );
	await expect( adminApp.locator( '.otp-app__save-feedback' ) ).toHaveCount( 0 );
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
			.locator( '.otp-app__save-feedback' )
			.filter( { hasText: 'Simulated persistence failure.' } )
	).toBeVisible();
	await expect(
		adminApp.locator( '.otp-app__save-feedback' ).filter( {
			hasText: 'Simulated persistence failure.',
		} )
	).toHaveAttribute( 'role', 'alert' );
	await expect( saveButton ).toHaveClass( /is-dirty/ );
	await expect( senderMode ).toHaveValue( 'unconfigured' );
	await expect( saveButton ).toBeEnabled();
} );

test( 'Reset dropdown supports keyboard use and respects tab reset ownership', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	const resetTrigger = adminApp.getByRole( 'button', { name: 'Reset' } );
	const menu = adminApp.getByRole( 'menu', { name: 'Reset' } );

	await resetTrigger.hover();
	await expect( menu ).toBeVisible();
	await expect( menu ).toHaveCSS( 'min-width', '250px' );
	const resetAllItem = menu.getByRole( 'menuitem', { name: 'Reset all' } );
	await resetAllItem.hover();
	await expect( menu ).toBeVisible();
	await expect( resetAllItem ).toBeVisible();
	const triggerBox = await resetTrigger.boundingBox();
	const menuBox = await menu.boundingBox();
	expect( triggerBox ).not.toBeNull();
	expect( menuBox ).not.toBeNull();
	expect( menuBox!.y ).toBeGreaterThan( triggerBox!.y + triggerBox!.height );
	await expect(
		adminApp.locator( '.otp-app__page-header' ).locator( '.otp-app__action-bar' )
	).toBeVisible();
	await expect( adminApp.locator( '.otp-app__action-bar' ) ).toHaveCSS( 'background-color', 'rgba(0, 0, 0, 0)' );
	await expect( adminApp.locator( '.otp-app__action-bar' ) ).toHaveCSS( 'border-top-width', '0px' );
	await expect( adminApp.locator( '.otp-app__action-bar' ) ).toHaveCSS( 'backdrop-filter', 'none' );
	await expect( adminApp.locator( '.otp-app__action-bar' ) ).toHaveCSS( 'box-shadow', 'none' );
	await page.mouse.move( 0, 0 );
	await expect( menu ).toHaveCount( 0 );

	await resetTrigger.focus();
	await page.keyboard.press( 'ArrowDown' );
	await expect( menu.getByRole( 'menuitem' ) ).toHaveCount( 1 );
	await expect(
		menu.getByRole( 'menuitem', { name: 'Reset all' } )
	).toBeVisible();

	await page.keyboard.press( 'Escape' );
	await expect( menu ).toHaveCount( 0 );
	await expect( resetTrigger ).toBeFocused();

	await resetTrigger.click();
	await expect( menu ).toBeVisible();
	await resetTrigger.click();
	await expect( menu ).toHaveCount( 0 );
	await resetTrigger.click();
	await expect( menu ).toBeVisible();
	await page.keyboard.press( 'Escape' );
	await expect( menu ).toHaveCount( 0 );
	await expect( resetTrigger ).toBeFocused();

	await adminApp.locator( '#otp-tab-general' ).click();
	await resetTrigger.click();
	await expect(
		menu.getByRole( 'menuitem', { name: 'Reset General' } )
	).toBeVisible();
	await adminApp.locator( '.otp-app__page-header h1' ).click();
	await expect( menu ).toHaveCount( 0 );

	await adminApp.locator( '#otp-tab-test' ).click();
	await resetTrigger.click();
	await expect( menu.getByRole( 'menuitem' ) ).toHaveCount( 1 );
	await expect(
		menu.getByRole( 'menuitem', { name: 'Reset all' } )
	).toBeVisible();
} );

test( 'reset this tab immediately and confirm reset all without saving', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-general' ).click();

	const senderMode = adminApp.locator( '#general-sender-mode' );
	await senderMode.selectOption( 'smart' );
	await expect( senderMode ).toHaveValue( 'smart' );
	await adminApp.locator( '#general-smart-backup-line-1' ).fill( '50004001' );

	// Establish a persisted non-default state without writing to the wp-env database.
	await page.route(
		'**/wp-json/melipayamak-otp/v1/settings',
		async ( route ) => {
			const payload = route.request().postDataJSON() as Record<
				string,
				unknown
			>;
			expect( payload ).not.toHaveProperty( 'clear_profiles' );
			const normalized = { ...payload };
			delete normalized.credential_updates;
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
	await expect( adminApp.locator( '.otp-app__save-feedback' ) ).toBeVisible();
	await page.unroute( '**/wp-json/melipayamak-otp/v1/settings' );
	const saveRequests: string[] = [];	page.on( 'request', ( request ) => {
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
	const resetMenuTrigger = adminApp.getByRole( 'button', { name: 'Reset' } );
	await resetMenuTrigger.click();
	const resetTabTrigger = adminApp.getByRole( 'menuitem', {
		name: 'Reset General',
	} );
	await expect( resetTabTrigger ).toBeVisible();
	await resetTabTrigger.click();
	await expect( page.getByRole( 'dialog' ) ).toHaveCount( 0 );

	await expect( senderMode ).toHaveValue( 'unconfigured' );
	await expect( saveButton ).toBeEnabled();
	expect( saveRequests ).toHaveLength( 0 );

	await senderMode.selectOption( 'specific' );
	await expect( senderMode ).toHaveValue( 'specific' );

	await resetMenuTrigger.click();
	const resetAllTrigger = adminApp.getByRole( 'menuitem', {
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
		'background-color',
		'rgb(255, 94, 94)'
	);
	await expect( confirmButton ).toHaveCSS(
		'color',
		'rgb(255, 255, 255)'
	);

	await cancelButton.click();
	await expect( dialog ).toHaveCount( 0 );
	await expect( senderMode ).toHaveValue( 'specific' );

	await resetMenuTrigger.click();
	await adminApp.getByRole( 'menuitem', { name: 'Reset all' } ).click();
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

	await adminApp.locator( '#otp-tab-logs' ).click();
	const toggle = adminApp.locator( '#error-reports-enabled' );
	const label = adminApp.locator( 'label[for="error-reports-enabled"]' );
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

test( 'Logs opt-in preference persists and explains its local-only behavior', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-logs' ).click();
	let logsPanel = adminApp.locator( '#otp-panel-logs' );
	let toggle = logsPanel.locator( '#error-reports-enabled' );
	let toggleLabel = logsPanel.locator( 'label[for="error-reports-enabled"]' );
	const initialEnabled = await toggle.isChecked();
	const nextEnabled = ! initialEnabled;

	await expect(
		logsPanel.getByText(
			'Enables local operational events with allowlisted fields only. Phone numbers, OTPs, passwords, credentials, tokens, and URLs are never logged; no remote reporting is enabled.'
		)
	).toBeVisible();

	await toggleLabel.click();
	await expect( toggle ).toBeChecked( { checked: nextEnabled } );
	await expect(
		logsPanel.getByText(
			nextEnabled
				? 'Logging is enabled. New privacy-safe events are stored locally; existing records remain subject to retention.'
				: 'Logging is disabled. No new operational events are recorded; existing records remain available until retention or manual clearing.'
		)
	).toBeVisible();

	await adminApp.locator( '.otp-app__save-button' ).click();
	await expect( adminApp.locator( '.otp-app__save-feedback' ) ).toContainText( 'Settings saved.' );

	await page.reload();
	await expect( adminApp ).toBeVisible();
	await adminApp.locator( '#otp-tab-logs' ).click();
	logsPanel = adminApp.locator( '#otp-panel-logs' );
	toggle = logsPanel.locator( '#error-reports-enabled' );
	toggleLabel = logsPanel.locator( 'label[for="error-reports-enabled"]' );
	await expect( toggle ).toBeChecked( { checked: nextEnabled } );

	await toggleLabel.click();
	await adminApp.locator( '.otp-app__save-button' ).click();
	await expect( adminApp.locator( '.otp-app__save-feedback' ) ).toContainText( 'Settings saved.' );
	await expect( toggle ).toBeChecked( { checked: initialEnabled } );
} );

test( 'Logs tab filters, paginates, inspects safe records, and confirms clear-all', async ( {
	page,
} ) => {
	await overrideWordPressSiteLocale( page, 'fa-IR' );
	const requests: Array<{ method: string; url: URL; nonce: string | undefined }> = [];
	await page.route(
		isLogsRestUrl,
		async ( route ) => {
			const request = route.request();
			const url = new URL( request.url() );
			requests.push( {
				method: request.method(),
				url,
				nonce: request.headers()[ 'x-wp-nonce' ],
			} );

			if ( request.method() === 'DELETE' ) {
				await new Promise( ( resolve ) => setTimeout( resolve, 150 ) );
				await route.fulfill( {
					status: 200,
					contentType: 'application/json',
					body: JSON.stringify( { success: true, cleared: 2 } ),
				} );
				return;
			}

			const secondPage = url.searchParams.get( 'before_id' ) === '100';
			if ( secondPage ) {
				await new Promise( ( resolve ) => setTimeout( resolve, 150 ) );
			}
			const item = secondPage
				? {
						id: 99,
						created_at: '2026-12-11 08:30:00',
						severity: 'warning',
						category: 'authentication',
						event: 'authentication.verification_failed',
						component: 'otp',
						reason: 'invalid_code',
						status_code: null,
						status_label: null,
						count: null,
						batch: null,
				  }
				: {
						id: 101,
						created_at: '2026-12-12 08:00:00',
						severity: 'error',
						category: 'delivery',
						event: 'authentication.delivery_failed',
						component: 'otp',
						reason: 'delivery_rejected',
						status_code: 503,
						status_label: null,
						count: null,
						batch: null,
				  };
			await route.fulfill( {
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify( {
					items: [ item ],
					has_more: ! secondPage,
					next_cursor: secondPage ? null : 100,
				} ),
			} );
		}
	);

	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-logs' ).click();
	const logsPanel = adminApp.locator( '#otp-panel-logs' );
	const filterOpener = logsPanel.getByRole( 'button', {
		name: 'Log filters',
	} );
	for ( const direction of [ 'ltr', 'rtl' ] ) {
		await logsPanel.evaluate( ( element, dir ) => element.setAttribute( 'dir', dir ), direction );
		const pageSizeBox = await logsPanel.getByRole( 'combobox', { name: 'Rows per page' } ).boundingBox();
		const filterBox = await filterOpener.boundingBox();
		if ( ! pageSizeBox || ! filterBox ) {
			throw new Error( 'Both Logs toolbar controls must be measurable.' );
		}
		if ( direction === 'ltr' ) {
			expect( filterBox.x + filterBox.width ).toBeLessThan( pageSizeBox.x );
		} else {
			expect( pageSizeBox.x + pageSizeBox.width ).toBeLessThan( filterBox.x );
		}
	}
	await logsPanel.evaluate( ( element ) => element.removeAttribute( 'dir' ) );
	await expect( filterOpener ).toHaveCSS( 'align-items', 'center' );
	await expect(
		adminApp.getByRole( 'heading', { name: 'Operational log history', exact: true } )
	).toHaveCount( 1 );
	await expect(
		filterOpener.locator( '.otp-app__logs-icon--adjustments-horizontal' )
	).toBeVisible();
	await expect(
		page.getByRole( 'dialog', { name: 'Log filters' } )
	).toHaveCount( 0 );
	await filterOpener.click();
	const filtersDialog = page.getByRole( 'dialog', { name: 'Log filters' } );
	await expect( filtersDialog ).toBeVisible();
	const severitySelect = filtersDialog.locator( '#otp-logs-filter-severity' );
	const categorySelect = filtersDialog.locator( '#otp-logs-filter-category' );
	const eventSelect = filtersDialog.locator( '#otp-logs-filter-event' );
	await expect( severitySelect ).toHaveClass( /otp-app__select/ );
	await expect( categorySelect ).toHaveClass( /otp-app__select/ );
	await expect( eventSelect ).toHaveClass( /otp-app__select/ );
	await expect( filtersDialog.locator( '.otp-app__field' ) ).toHaveCount( 3 );
	await expect( severitySelect ).toHaveCSS( 'min-height', '48px' );
	await expect( severitySelect ).toHaveCSS( 'border-radius', '3px' );
	await expect( severitySelect ).toHaveCSS( 'border-top-color', 'rgb(234, 239, 245)' );
	await expect(
		filtersDialog.locator( '.otp-app__field-label' ).first()
	).toHaveCSS( 'color', 'rgb(94, 97, 104)' );
	await expect(
		filtersDialog.locator( '.otp-app__logs-filters' )
	).toHaveCSS( 'box-shadow', 'none' );
	await expect(
		filtersDialog.getByRole( 'button', { name: 'Apply filters' } )
	).toHaveClass( /button-primary/ );
	const applyButton = filtersDialog.getByRole( 'button', {
		name: 'Apply filters',
	} );
	await expect( applyButton ).toHaveCSS( 'min-height', '46px' );
	await expect( applyButton ).toHaveCSS( 'border-radius', '50px' );
	await expect( applyButton ).toHaveCSS( 'background-color', 'rgb(106, 200, 71)' );
	const resetButton = filtersDialog.getByRole( 'button', {
		name: 'Reset',
		exact: true,
	} );
	await expect( resetButton ).toHaveClass( /otp-app__field-action/ );
	await expect( resetButton ).toHaveCSS( 'min-height', '38px' );
	const actionLayout = await filtersDialog
		.locator( '.otp-app__logs-filter-actions' )
		.evaluate( ( element ) => {
			const actions = Array.from( element.querySelectorAll( 'button' ) );
			return {
				width: ( element as HTMLElement ).clientWidth,
				buttons: actions.map( ( button ) => ( {
					width: button.offsetWidth,
					top: button.offsetTop,
					height: button.offsetHeight,
				} ) ),
			};
		} );
	expect( actionLayout.buttons ).toHaveLength( 2 );
	expect( actionLayout.buttons[ 0 ].width ).toBe( actionLayout.width );
	expect( actionLayout.buttons[ 1 ].width ).toBe( actionLayout.width );
	expect(
		actionLayout.buttons[ 0 ].top + actionLayout.buttons[ 0 ].height
	).toBeLessThan( actionLayout.buttons[ 1 ].top );
	await expect(
		resetButton.locator( '.otp-app__logs-icon--refresh' )
	).toBeVisible();
	const filterGrid = filtersDialog.locator( '.otp-app__logs-filters' );
	await expect.poll( async () =>
		filterGrid.evaluate( ( element ) =>
			getComputedStyle( element ).gridTemplateColumns.split( ' ' ).length
		)
	).toBe( 1 );
	await expect(
		filtersDialog.locator( '.otp-app__logs-filter-actions' )
	).toHaveCSS( 'grid-column-start', 'auto' );
	await expect(
		filtersDialog.locator( '.otp-app__logs-filter-selects' )
	).toHaveCSS( 'grid-row-start', 'auto' );
	await expect(
		filtersDialog.locator( '.otp-app__logs-filter-dates' )
	).toHaveCSS( 'grid-row-start', 'auto' );

	await severitySelect.focus();
	await expect( severitySelect ).toBeFocused();
	await filtersDialog.locator( '.components-modal__header' ).click();
	await expect( severitySelect ).not.toBeFocused();
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.emulateMedia( { reducedMotion: 'reduce' } );
	await logsPanel.evaluate( ( element ) => element.setAttribute( 'dir', 'rtl' ) );

	const applyBox = await applyButton.boundingBox();
	const resetBox = await resetButton.boundingBox();
	if ( ! applyBox || ! resetBox ) {
		throw new Error( 'Both filter actions must be measurable.' );
	}
	expect( applyBox.y + applyBox.height ).toBeLessThan( resetBox.y );
	expect( applyBox.width ).toBe( resetBox.width );

	const filterDimensions = await filtersDialog
		.locator( '.otp-app__logs-filters' )
		.evaluate( ( element ) => ( {
			scrollWidth: element.scrollWidth,
			clientWidth: element.clientWidth,
		} ) );
	expect( filterDimensions.scrollWidth ).toBeLessThanOrEqual(
		filterDimensions.clientWidth
	);
	await filtersDialog.getByRole( 'button', { name: 'Close' } ).click();
	await expect( filtersDialog ).toHaveCount( 0 );
	expect(
		await logsPanel.evaluate( ( element ) => getComputedStyle( element ).direction )
	).toBe( 'rtl' );
	expect(
		await logsPanel
			.locator( '.otp-app__logs-table' )
			.evaluate( ( element ) => getComputedStyle( element ).display )
	).toBe( 'block' );
	const reducedMotionDuration = await logsPanel
		.locator( '.otp-app__logs-table' )
		.evaluate( ( element ) => getComputedStyle( element ).animationDuration );
	expect( Number.parseFloat( reducedMotionDuration ) ).toBeGreaterThan( 0 );
	expect( Number.parseFloat( reducedMotionDuration ) ).toBeLessThan( 0.001 );
	await expect( logsPanel.getByRole( 'table' ).getByText( 'OTP delivery failed' ) ).toBeVisible();
	await expect( logsPanel.getByRole( 'table' ).getByText( 'Provider rejected the delivery request' ) ).toBeVisible();
	await expect( logsPanel.getByRole( 'button', { name: 'Clear all logs' } ) ).toBeEnabled();
	await expect(
		logsPanel.getByRole( 'button', { name: 'Clear all logs' } )
	).toHaveClass( /otp-app__button--danger/ );
	await expect(
		logsPanel.getByRole( 'button', { name: 'View details' } )
	).toHaveClass( /otp-app__field-action/ );
	await expect(
		logsPanel.getByRole( 'button', { name: 'Load more' } )
	).toHaveClass( /otp-app__field-action/ );
	await expect( logsPanel.locator( 'input[type="search"]' ) ).toHaveCount( 0 );
	await expect( logsPanel.getByRole( 'button', { name: 'Delete' } ) ).toHaveCount( 0 );
	expect( requests[ 0 ]?.nonce ).toBeTruthy();
	const rowsPerPage = logsPanel.getByRole( 'combobox', {
		name: 'Rows per page',
	} );
	await expect( rowsPerPage ).toHaveValue( '20' );
	expect( requests[ 0 ]?.url.searchParams.get( 'page_size' ) ).toBe( '20' );
	await expect( rowsPerPage.locator( 'option' ) ).toHaveText( [
		'20',
		'50',
		'100',
	] );

	await filterOpener.click();
	await expect( filtersDialog ).toBeVisible();
	await severitySelect.selectOption( 'error' );
	await categorySelect.selectOption( 'delivery' );
	await eventSelect.selectOption( 'authentication.delivery_failed' );
	await expect(
		filtersDialog.locator( '.otp-app__logs-icon--check' )
	).toBeVisible();
	await filtersDialog.getByRole( 'button', { name: 'Apply filters' } ).click();
	await expect.poll( () => requests.length ).toBeGreaterThanOrEqual( 2 );
	expect( requests.at( -1 )?.url.searchParams.get( 'severity' ) ).toBe( 'error' );
	expect( requests.at( -1 )?.url.searchParams.get( 'category' ) ).toBe( 'delivery' );
	expect( requests.at( -1 )?.url.searchParams.get( 'event' ) ).toBe( 'authentication.delivery_failed' );

	const filterCount = filterOpener.locator( '.otp-app__logs-filter-count' );
	await expect( filterCount ).toHaveText( '3' );
	await expect( filterCount ).toHaveCSS( 'align-items', 'center' );
	await filterOpener.click();
	await expect( filtersDialog ).toBeVisible();
	await resetButton.click();
	await expect( filterCount ).toHaveCount( 0 );
	await expect.poll( () => requests.at( -1 )?.url.searchParams.get( 'severity' ) ).toBeNull();
	await expect( filtersDialog ).toBeVisible();
	await filtersDialog.getByRole( 'button', { name: 'Close' } ).click();
	await expect( filtersDialog ).toHaveCount( 0 );
	await filterOpener.click();
	await expect( filtersDialog ).toBeVisible();
	const fromDateTrigger = filtersDialog.getByRole( 'button', {
		name: 'From date (Jalali)',
	} );
	const modalScrollHeight = await filtersDialog.locator( '.components-modal__content' ).evaluate(
		( element ) => element.scrollHeight
	);
	await fromDateTrigger.click();
	const fromCalendar = page.getByRole( 'dialog', {
		name: 'From date (Jalali)',
	} );
	await expect( fromCalendar ).toBeVisible();
	await expect( fromCalendar ).toHaveCSS( 'position', 'fixed' );
	await expect( filtersDialog.locator( '.components-modal__content' ) ).toHaveJSProperty(
		'scrollHeight',
		modalScrollHeight
	);
	await expect( fromDateTrigger ).toHaveAttribute( 'aria-expanded', 'true' );
	await expect(
		fromDateTrigger.locator( '.otp-app__logs-icon--calendar' )
	).toHaveCSS( 'mask-image', /^url\(/ );
	await page.keyboard.press( 'Escape' );
	await expect( fromCalendar ).toHaveCount( 0 );
	await expect( filtersDialog ).toBeVisible();
	await expect( fromDateTrigger ).toBeFocused();
	await fromDateTrigger.press( 'Enter' );
	await expect( fromCalendar ).toBeVisible();
	const toDateTrigger = filtersDialog.getByRole( 'button', {
		name: 'To date (Jalali)',
	} );
	const toCalendar = page.getByRole( 'dialog', {
		name: 'To date (Jalali)',
	} );
	await page.keyboard.press( 'Escape' );
	await toDateTrigger.click();
	await expect( fromCalendar ).toHaveCount( 0 );
	await expect( toCalendar ).toBeVisible();
	await page.keyboard.press( 'Escape' );
	await fromDateTrigger.click();
	await expect( toCalendar ).toHaveCount( 0 );
	await expect( fromCalendar ).toHaveCSS( 'direction', 'rtl' );
	await expect( fromDateTrigger ).toHaveCSS( 'min-height', '48px' );
	await expect( fromCalendar ).toHaveCSS( 'background-color', 'rgb(255, 255, 255)' );
	await expect(
		fromCalendar.locator( '.otp-app__jalali-calendar-header button' ).first()
	).toHaveCSS( 'height', '38px' );
	const calendarSelectors = fromCalendar.locator(
		'.otp-app__jalali-calendar-selectors select'
	);
	const yearSelect = calendarSelectors.nth( 1 );
	const initialYear = await yearSelect.inputValue();
	const initialYearOptions = await yearSelect.locator( 'option' ).evaluateAll(
		( options ) => options.map( ( option ) => ( option as HTMLOptionElement ).value )
	);
	expect(
		initialYearOptions.every(
			( year ) => Number( year ) <= Number( initialYear )
		)
	).toBe( true );
	const weekdayCells = fromCalendar.locator(
		'.otp-app__jalali-calendar-weekdays span'
	);
	const saturdayBox = await weekdayCells.first().boundingBox();
	const fridayBox = await weekdayCells.last().boundingBox();
	if ( ! saturdayBox || ! fridayBox ) {
		throw new Error( 'Jalali weekday headers must be measurable.' );
	}
	expect( saturdayBox.x ).toBeGreaterThan( fridayBox.x );

	const dayPositions = await fromCalendar
		.locator( '.otp-app__jalali-calendar-days button[data-date]' )
		.evaluateAll( ( buttons ) => {
			const rows = new Map< number, Array< { date: string; x: number } > >();
			buttons.forEach( ( button ) => {
				const rect = button.getBoundingClientRect();
				const row = Math.round( rect.y );
				const dates = rows.get( row ) || [];
				dates.push( {
					date: button.getAttribute( 'data-date' ) || '',
					x: rect.x,
				} );
				rows.set( row, dates );
			} );
			const row = Array.from( rows.values() ).find(
				( dates ) => dates.length > 1
			);
			return ( row || [] )
				.sort( ( first, second ) =>
					first.date.localeCompare( second.date )
				)
				.map( ( date ) => date.x );
		} );
	expect( dayPositions.length ).toBeGreaterThan( 1 );
	expect(
		dayPositions.every(
			( position, index ) =>
				index === 0 || dayPositions[ index - 1 ] > position
		)
	).toBe( true );
	const calendarHeader = fromCalendar.locator(
		'.otp-app__jalali-calendar-header'
	);
	const controlHeights = await calendarHeader
		.locator( 'button, select' )
		.evaluateAll( ( controls ) =>
			controls.map( ( control ) =>
				Math.round( control.getBoundingClientRect().height )
			)
		);
	expect( new Set( controlHeights ) ).toEqual( new Set( [ 38 ] ) );
	await filtersDialog.locator( '.components-modal__header' ).click();
	await expect( fromCalendar ).toHaveCount( 0 );
	await fromDateTrigger.click();
	await expect( fromCalendar ).toBeVisible();
	await yearSelect.click();
	await expect( yearSelect ).toHaveValue( initialYear );
	const currentYear = Number( initialYear );
	await yearSelect.selectOption( String( currentYear ) );
	await calendarSelectors.nth( 0 ).selectOption( '11' );
	const nextMonthButton = fromCalendar.getByRole( 'button', {
		name: 'Next month',
	} );
	await expect( nextMonthButton ).toBeEnabled();
	await nextMonthButton.click();
	await expect( calendarSelectors.nth( 0 ) ).toHaveValue( '12' );
	await expect( nextMonthButton ).toBeDisabled();
	const previousYear = String( currentYear - 1 );
	await yearSelect.selectOption( previousYear );
	await calendarSelectors.nth( 0 ).selectOption( '12' );
	await expect( yearSelect ).toHaveValue( previousYear );
	await expect(
		await yearSelect.locator( 'option' ).evaluateAll(
			( options ) => options.map( ( option ) => ( option as HTMLOptionElement ).value )
		)
	).toEqual( initialYearOptions );
	await yearSelect.click();
	await expect( yearSelect ).toHaveValue( previousYear );
	await expect( calendarSelectors.nth( 0 ) ).toHaveValue( '12' );
	await expect(
		calendarSelectors.nth( 1 ).locator( 'option:checked' )
	).toHaveText(
		new Intl.NumberFormat( 'fa-IR', { useGrouping: false } ).format(
			Number( previousYear )
		)
	);
	await expect( calendarSelectors.nth( 1 ).locator( 'option:checked' ) ).not.toContainText( /[,٬]/ );
	await expect( calendarSelectors.nth( 0 ) ).toHaveCSS( 'border-radius', '3px' );
	await expect( calendarSelectors.nth( 0 ) ).toHaveCSS( 'appearance', 'none' );
	await expect( calendarSelectors.nth( 1 ) ).toHaveCSS( 'border-radius', '3px' );
	const fromDay = fromCalendar
		.locator( '.otp-app__jalali-calendar-day' )
		.first();
	const selectedIsoDate = await fromDay.getAttribute( 'data-date' );
	expect( selectedIsoDate ).toMatch( /^\d{4}-\d{2}-\d{2}$/ );
	await fromDay.click();

	await toDateTrigger.click();
	await toCalendar
		.locator( `[data-date="${ selectedIsoDate }"]` )
		.click();

	await filtersDialog.getByRole( 'button', { name: 'Apply filters' } ).click();
	await expect.poll( () => requests.length ).toBeGreaterThanOrEqual( 4 );
	expect(
		requests.at( -1 )?.url.searchParams.get( 'date_from' )
	).toBe( selectedIsoDate );
	expect(
		requests.at( -1 )?.url.searchParams.get( 'date_to' )
	).toBe( selectedIsoDate );

	await expect( filtersDialog ).toHaveCount( 0 );
	await filterOpener.click();
	await filtersDialog.getByRole( 'button', { name: 'Reset', exact: true } ).click();
	await expect( severitySelect ).toHaveValue( '' );
	await expect( categorySelect ).toHaveValue( '' );
	await expect( eventSelect ).toHaveValue( '' );
	await expect(
		filtersDialog.locator( '.otp-app__jalali-date-trigger' ).nth( 0 )
	).toContainText( '—' );
	await expect(
		filtersDialog.locator( '.otp-app__jalali-date-trigger' ).nth( 1 )
	).toContainText( '—' );
	await expect.poll( () => requests.length ).toBeGreaterThanOrEqual( 5 );
	expect( requests.at( -1 )?.url.searchParams.get( 'severity' ) ).toBeNull();
	expect( requests.at( -1 )?.url.searchParams.get( 'category' ) ).toBeNull();
	expect( requests.at( -1 )?.url.searchParams.get( 'event' ) ).toBeNull();
	expect( requests.at( -1 )?.url.searchParams.get( 'date_from' ) ).toBeNull();
	expect( requests.at( -1 )?.url.searchParams.get( 'date_to' ) ).toBeNull();
	await filtersDialog.getByRole( 'button', { name: 'Close' } ).click();
	await expect( filtersDialog ).toHaveCount( 0 );

	await logsPanel.getByRole( 'button', { name: 'View details' } ).click();
	const details = page.getByRole( 'dialog' );
	await expect( details ).toBeVisible();
	await expect( details.getByText( 'delivery_rejected' ) ).toHaveCount( 0 );
	await expect( details.getByText( 'Provider rejected the delivery request' ) ).toBeVisible();
	await expect( details.locator( '.otp-app__logs-details' ) ).toHaveCSS( 'display', 'grid' );
	await expect( details.locator( '.otp-app__logs-detail' ).first() ).toHaveCSS( 'display', 'grid' );
	await expect( details.locator( '.otp-app__log-severity' ) ).toHaveCSS( 'border-radius', '50px' );
	expect(
		await details
			.locator( '.otp-app__logs-details' )
			.evaluate(
				( element ) =>
					getComputedStyle( element ).gridTemplateColumns.split( ' ' )
						.length
			)
	).toBe( 1 );
	await details.getByRole( 'button', { name: 'Close' } ).click();
	await expect( details ).toHaveCount( 0 );

	const loadMoreButton = logsPanel.locator(
		'.otp-app__logs-pagination button'
	);
	await loadMoreButton.click();
	await expect( loadMoreButton ).toBeDisabled();
	await expect( loadMoreButton ).toContainText( 'Loading…' );
	await expect( logsPanel.getByRole( 'table' ).getByText( 'Verification failed' ) ).toBeVisible();
	expect( requests.at( -1 )?.url.searchParams.get( 'before_id' ) ).toBe( '100' );
	expect( requests.at( -1 )?.url.searchParams.get( 'page_size' ) ).toBe( '20' );

	await rowsPerPage.selectOption( '50' );
	await expect.poll( () => requests.at( -1 )?.url.searchParams.get( 'page_size' ) ).toBe( '50' );
	expect( requests.at( -1 )?.url.searchParams.get( 'before_id' ) ).toBeNull();
	await expect( logsPanel.getByRole( 'table' ).getByText( 'OTP delivery failed' ) ).toBeVisible();
	await expect( logsPanel.getByRole( 'table' ).getByText( 'Verification failed' ) ).toHaveCount( 0 );
	await loadMoreButton.click();
	await expect( logsPanel.getByRole( 'table' ).getByText( 'Verification failed' ) ).toBeVisible();
	expect( requests.at( -1 )?.url.searchParams.get( 'before_id' ) ).toBe( '100' );
	expect( requests.at( -1 )?.url.searchParams.get( 'page_size' ) ).toBe( '50' );

	await logsPanel.getByRole( 'button', { name: 'Clear all logs' } ).click();
	let confirmation = page.getByRole( 'dialog' );
	await expect( confirmation ).toBeVisible();
	await expect(
		confirmation.getByRole( 'button', { name: 'Cancel' } )
	).toHaveClass( /otp-app__button--neutral/ );
	await confirmation.getByRole( 'button', { name: 'Cancel' } ).click();
	await expect( page.getByRole( 'dialog' ) ).toHaveCount( 0 );
	await logsPanel.getByRole( 'button', { name: 'Clear all logs' } ).click();
	confirmation = page.getByRole( 'dialog' );
	await expect( confirmation ).toBeVisible();
	await expect(
		confirmation.getByRole( 'button', { name: 'Confirm clear all' } )
	).toHaveClass( /otp-app__button--danger/ );
	const confirmClearButton = confirmation.locator(
		'.otp-app__button--danger'
	);
	await confirmClearButton.click();
	await expect( confirmClearButton ).toBeDisabled();
	await expect( confirmation.getByRole( 'button', { name: 'Clearing…' } ) ).toBeVisible();
	await expect( logsPanel.getByText( 'Operational logs were cleared successfully.' ) ).toBeVisible();
	await expect( logsPanel.getByText( 'No log records found' ) ).toBeVisible();
	expect( requests[ requests.length - 1 ]?.method ).toBe( 'DELETE' );
	expect( requests[ requests.length - 1 ]?.nonce ).toBeTruthy();
} );

test( 'Logs date filters use Gregorian pickers for an English site locale', async ( {
	page,
} ) => {
	await overrideWordPressSiteLocale( page, 'en-US' );
	const requests: URL[] = [];
	await page.route(
		isLogsRestUrl,
		async ( route ) => {
			requests.push( new URL( route.request().url() ) );
			await route.fulfill( {
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify( {
					items: [],
					has_more: false,
					next_cursor: null,
				} ),
			} );
		}
	);
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-logs' ).click();
	const logsPanel = adminApp.locator( '#otp-panel-logs' );
	await logsPanel.getByRole( 'button', { name: 'Log filters' } ).click();
	const filtersDialog = page.getByRole( 'dialog', { name: 'Log filters' } );
	await expect( filtersDialog ).toBeVisible();

	await expect( logsPanel ).toHaveCSS( 'direction', 'ltr' );
	await expect( filtersDialog.locator( '#otp-logs-filter-severity' ) ).toHaveClass( /otp-app__select/ );
	await expect( filtersDialog.locator( '#otp-logs-filter-category' ) ).toHaveClass( /otp-app__select/ );
	await expect( filtersDialog.locator( '#otp-logs-filter-event' ) ).toHaveClass( /otp-app__select/ );
	await expect( filtersDialog.locator( 'input[type="date"]' ) ).toHaveCount( 2 );
	await expect(
		filtersDialog.locator( 'input[type="date"]' ).first()
	).toHaveAttribute( 'lang', 'en-US' );
	await expect(
		filtersDialog.locator( '.otp-app__jalali-date-picker' )
	).toHaveCount( 0 );
	await expect(
		filtersDialog.getByLabel( 'From date (Gregorian)' )
	).toBeVisible();
	await expect(
		filtersDialog.getByLabel( 'To date (Gregorian)' )
	).toBeVisible();

	await filtersDialog
		.getByLabel( 'From date (Gregorian)' )
		.fill( '2026-12-01' );
	await filtersDialog
		.getByLabel( 'To date (Gregorian)' )
		.fill( '2026-12-12' );
	await filtersDialog.getByRole( 'button', { name: 'Apply filters' } ).click();
	await expect.poll( () => requests.length ).toBeGreaterThanOrEqual( 2 );
	expect( requests.at( -1 )?.searchParams.get( 'date_from' ) ).toBe(
		'2026-12-01'
	);
	expect( requests.at( -1 )?.searchParams.get( 'date_to' ) ).toBe(
		'2026-12-12'
	);
} );

test( 'Logs tab reads and clears a persisted record through real WordPress REST', async ( {
	page,
} ) => {
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-logs' ).click();
	const logsPanel = adminApp.locator( '#otp-panel-logs' );

	await expect( logsPanel.getByRole( 'table' ).getByText( 'Verification failed' ) ).toBeVisible();
	await expect( logsPanel.getByRole( 'table' ).getByText( 'Invalid verification code' ) ).toBeVisible();
	await expect( logsPanel.getByRole( 'button', { name: 'Clear all logs' } ) ).toBeEnabled();

	await logsPanel.getByRole( 'button', { name: 'Clear all logs' } ).click();
	let confirmation = page.getByRole( 'dialog' );
	await expect( confirmation ).toBeVisible();
	await expect( confirmation.getByRole( 'button', { name: 'Cancel' } ) ).toHaveClass( /otp-app__button--neutral/ );
	await confirmation.getByRole( 'button', { name: 'Cancel' } ).click();
	await expect( page.getByRole( 'dialog' ) ).toHaveCount( 0 );
	await logsPanel.getByRole( 'button', { name: 'Clear all logs' } ).click();
	confirmation = page.getByRole( 'dialog' );
	await expect( confirmation ).toBeVisible();
	await expect( confirmation.getByRole( 'button', { name: 'Confirm clear all' } ) ).toHaveClass( /otp-app__button--danger/ );
	await confirmation.getByRole( 'button', { name: 'Confirm clear all' } ).click();

	await expect( logsPanel.getByText( 'Operational logs were cleared successfully.' ) ).toBeVisible();
	await expect( logsPanel.getByText( 'No log records found' ) ).toBeVisible();
} );

test( 'Logs tab shows a generic error and recovers on retry', async ( {
	page,
} ) => {
	let attempts = 0;
	await page.route(
		isLogsRestUrl,
		async ( route ) => {
			attempts += 1;
			if ( attempts === 1 ) {
				await route.fulfill( {
					status: 500,
					contentType: 'application/json',
					body: JSON.stringify( {
						code: 'logs_storage_unavailable',
						message: 'Sensitive SQL connection details must not reach the browser.',
						data: { status: 500 },
					} ),
				} );
				return;
			}
			await route.fulfill( {
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify( {
					items: [],
					has_more: false,
					next_cursor: null,
				} ),
			} );
		}
	);

	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-logs' ).click();
	const logsPanel = adminApp.locator( '#otp-panel-logs' );
	await expect(
		logsPanel.getByText( 'Operational logs are temporarily unavailable. Please try again.' )
	).toBeVisible();
	await expect(
		logsPanel.getByText( 'Sensitive SQL connection details must not reach the browser.' )
	).toHaveCount( 0 );

	await logsPanel.getByRole( 'button', { name: 'Retry' } ).click();
	await expect( logsPanel.getByText( 'No log records found' ) ).toBeVisible();
	expect( attempts ).toBe( 2 );
} );

test( 'Logs tab preserves loaded rows and labels them stale when pagination fails', async ( {
	page,
} ) => {
	let pageRequests = 0;
	await page.route(
		isLogsRestUrl,
		async ( route ) => {
			const url = new URL( route.request().url() );
			if ( url.searchParams.has( 'before_id' ) ) {
				await route.fulfill( {
					status: 500,
					contentType: 'application/json',
					body: JSON.stringify( { message: 'Private storage failure.' } ),
				} );
				return;
			}
			pageRequests += 1;
			await route.fulfill( {
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify( {
					items: [
						{
							id: 101,
							created_at: '2026-12-12 08:00:00',
							severity: 'warning',
							category: 'authentication',
							event: 'authentication.verification_failed',
							component: 'otp',
							reason: 'invalid_code',
							status_code: null,
							status_label: null,
							count: null,
							batch: null,
						},
					],
					has_more: pageRequests === 1,
					next_cursor: pageRequests === 1 ? 100 : null,
				} ),
			} );
		}
	);

	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-logs' ).click();
	const logsPanel = adminApp.locator( '#otp-panel-logs' );
	await expect( logsPanel.getByRole( 'table' ).getByText( 'Verification failed' ) ).toBeVisible();

	await logsPanel.getByRole( 'button', { name: 'Load more' } ).click();
	await expect(
		logsPanel.getByText( 'Previously loaded records remain visible. Some older records may be missing until you retry.' )
	).toBeVisible();
	await expect( logsPanel.getByRole( 'table' ).getByText( 'Verification failed' ) ).toBeVisible();

	await logsPanel.getByRole( 'button', { name: 'Retry' } ).click();
	await expect( logsPanel.getByRole( 'table' ).getByText( 'Verification failed' ) ).toBeVisible();
	await expect(
		logsPanel.getByText( 'Previously loaded records remain visible. Some older records may be missing until you retry.' )
	).toHaveCount( 0 );
	expect( pageRequests ).toBe( 2 );
} );

test( 'Styles settings persist after save and reload without changing the saved baseline', async ( {
	page,
} ) => {
	test.setTimeout( 120_000 );
	page.setDefaultTimeout( 15_000 );
	page.setDefaultNavigationTimeout( 30_000 );
	const adminApp = await openAdminSettings( page );
	await adminApp.locator( '#otp-tab-styles' ).click();

	const template = adminApp.locator( '#authentication-template' );
	const logoAlignment = adminApp.locator( '#logo-alignment' );
	const siteNamePosition = adminApp.locator( '#site-name-position' );
	const formAlignment = adminApp.locator( '#style-alignment' );
	const saveButton = adminApp.locator( '.otp-app__save-button' );
	const selectTemplate = async ( value: string ) => {
		await template.locator( `label[for="authentication-template-${ value }"]` ).click();
	};

	const original = await page.evaluate( () => {
		const value = ( selector: string ) =>
			( document.querySelector( selector ) as HTMLInputElement ).value;
		const checkedValue = ( selector: string ) =>
			( document.querySelector( selector + ' input:checked' ) as HTMLInputElement ).value;
		const checked = ( selector: string ) =>
			( document.querySelector( selector ) as HTMLInputElement ).checked;

		return {
			template: checkedValue( '#authentication-template' ),
			logoAlignment: checkedValue( '#logo-alignment' ),
			siteNamePosition: checkedValue( '#site-name-position' ),
			formAlignment: checkedValue( '#style-alignment' ),
			logoEnabled: checked( '#logo-enabled' ),
			copyrightEnabled: checked( '#copyright-enabled' ),
			siteName: value( '#site-name' ),
			copyrightText: value( '#copyright-text' ),
			spacing: value( '#style-spacing input[type="number"]' ),
			fontSize: value( '#style-font-size input[type="number"]' ),
			borderRadius: document.querySelector( '#style-border-radius input[type="number"]' )?.value ?? '',
			contentWidth: document.querySelector( '#style-content-width input[type="number"]' )?.value ?? '',
			borderRadiusSpecial: document.querySelector( '#style-border-radius .otp-app__number-special' )?.getAttribute( 'aria-pressed' ) === 'true',
			contentWidthSpecial: document.querySelector( '#style-content-width .otp-app__number-special' )?.getAttribute( 'aria-pressed' ) === 'true',
		};
	} );

	const saveAndReload = async () => {
		await expect( saveButton ).toBeEnabled();
		await saveButton.click();
		await expect( adminApp.locator( '.otp-app__save-feedback' ) ).toContainText( 'Settings saved.' );
		await page.reload();
		await expect( adminApp ).toBeVisible();
		await adminApp.locator( '#otp-tab-styles' ).click();
	};

	const restoreOriginal = async () => {
		await page.reload();
		await expect( adminApp ).toBeVisible();
		await adminApp.locator( '#otp-tab-styles' ).click();
		await selectTemplate( original.template );
		await logoAlignment.locator( `input[type="radio"][value="${ original.logoAlignment }"]` ).check();
		await siteNamePosition.locator( `input[type="radio"][value="${ original.siteNamePosition }"]` ).check();
		await formAlignment.locator( `input[type="radio"][value="${ original.formAlignment }"]` ).check();
		await adminApp.locator( '#logo-enabled' ).setChecked( original.logoEnabled );
		await adminApp.locator( '#copyright-enabled' ).setChecked( original.copyrightEnabled );
		await adminApp.locator( '#site-name' ).fill( original.siteName );
		await adminApp.locator( '#copyright-text' ).fill( original.copyrightText );
		await adminApp.locator( '#style-spacing input[type="number"]' ).fill( original.spacing );
		await adminApp.locator( '#style-font-size input[type="number"]' ).fill( original.fontSize );
		if ( original.borderRadiusSpecial ) {
			await adminApp.locator( '#style-border-radius .otp-app__number-special' ).click();
		} else {
			await adminApp.locator( '#style-border-radius input[type="number"]' ).fill( original.borderRadius );
		}
		if ( original.contentWidthSpecial ) {
			await adminApp.locator( '#style-content-width .otp-app__number-special' ).click();
		} else {
			await adminApp.locator( '#style-content-width input[type="number"]' ).fill( original.contentWidth );
		}
		await saveButton.click();
		await expect( adminApp.locator( '.otp-app__save-feedback' ) ).toContainText( 'Settings saved.' );
	};

	try {
		await selectTemplate( 'snapp' );
		await logoAlignment.locator( 'input[type="radio"][value="left"]' ).check();
		await siteNamePosition.locator( 'input[type="radio"][value="below"]' ).check();
		await formAlignment.locator( 'input[type="radio"][value="right"]' ).check();
		console.log( '[styles-persistence] selected template and radio controls' );
		await adminApp.locator( '#logo-enabled' ).setChecked( ! original.logoEnabled );
		await adminApp.locator( '#copyright-enabled' ).setChecked( ! original.copyrightEnabled );
		await adminApp.locator( '#site-name' ).fill( 'M27 persistence verification' );
		await adminApp.locator( '#copyright-text' ).fill( 'M27 regression persistence verification' );
		console.log( '[styles-persistence] updated toggles and text fields' );
		await adminApp.locator( '#style-spacing input[type="number"]' ).fill( '28' );
		await adminApp.locator( '#style-font-size input[type="number"]' ).fill( '18' );
		const radiusSpecial = adminApp.locator( '#style-border-radius .otp-app__number-special' );
		const widthSpecial = adminApp.locator( '#style-content-width .otp-app__number-special' );
		if ( await radiusSpecial.getAttribute( 'aria-pressed' ) === 'true' ) {
			await radiusSpecial.click();
		}
		if ( await widthSpecial.getAttribute( 'aria-pressed' ) === 'true' ) {
			await widthSpecial.click();
		}
		await adminApp.locator( '#style-border-radius input[type="number"]' ).fill( '14' );
		await adminApp.locator( '#style-content-width input[type="number"]' ).fill( '640' );
		console.log( '[styles-persistence] updated numeric fields; checking save state' );
		await expect( saveButton ).toBeEnabled();

		await saveAndReload();

		await expect( template.locator( 'input[type="radio"][value="snapp"]' ) ).toBeChecked();
		await expect( logoAlignment.locator( 'input[type="radio"][value="left"]' ) ).toBeChecked();
		await expect( siteNamePosition.locator( 'input[type="radio"][value="below"]' ) ).toBeChecked();
		await expect( formAlignment.locator( 'input[type="radio"][value="right"]' ) ).toBeChecked();
		await expect( adminApp.locator( '#logo-enabled' ) ).toBeChecked( { checked: ! original.logoEnabled } );
		await expect( adminApp.locator( '#copyright-enabled' ) ).toBeChecked( { checked: ! original.copyrightEnabled } );
		await expect( adminApp.locator( '#site-name' ) ).toHaveValue( 'M27 persistence verification' );
		await expect( adminApp.locator( '#copyright-text' ) ).toHaveValue( 'M27 regression persistence verification' );
		await expect( adminApp.locator( '#style-spacing input[type="number"]' ) ).toHaveValue( '28' );
		await expect( adminApp.locator( '#style-font-size input[type="number"]' ) ).toHaveValue( '18' );
		await expect( adminApp.locator( '#style-border-radius input[type="number"]' ) ).toHaveValue( '14' );
		await expect( adminApp.locator( '#style-content-width input[type="number"]' ) ).toHaveValue( '640' );
	} finally {
		await restoreOriginal();
		await page.reload();
		await expect( adminApp ).toBeVisible();
		await adminApp.locator( '#otp-tab-styles' ).click();
		await expect( adminApp.locator( '#site-name' ) ).toHaveValue( original.siteName );
		await expect( adminApp.locator( '#copyright-text' ) ).toHaveValue( original.copyrightText );
	}
} );

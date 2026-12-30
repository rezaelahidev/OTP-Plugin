import { expect, test, type Page } from '@playwright/test';
import {
	assertLocalTargetResolvesLocally,
	getLocalBaseUrl,
} from './local-target';

const baseUrl = getLocalBaseUrl();
const adminPath = '/wp-admin/admin.php?page=melipayamak-otp';

// Expected values are the pinned UI Kit's card and typography contract, not
// values read back from the generated plugin stylesheet under test.
const brand = '#6ac847';
const cardShadow = 'rgba(59, 101, 169, 0.12) 0px 3px 30px 0px';

async function token( page: Page, selector: string, name: string ) {
	return page.locator( selector ).evaluate(
		( element, property ) =>
			getComputedStyle( element ).getPropertyValue( property ).trim(),
		name
	);
}

async function login( page: Page ) {
	await page.goto( new URL( '/wp-login.php', baseUrl ).href );
	await page.locator( '#user_login' ).fill( process.env.WP_ADMIN_USERNAME as string );
	await page.locator( '#user_pass' ).fill( process.env.WP_ADMIN_PASSWORD as string );
	await Promise.all( [
		page.waitForURL( ( url ) => url.pathname.includes( '/wp-admin/' ), { timeout: 60_000 } ),
		page.locator( '#wp-submit' ).click(),
	] );
	await expect( page.locator( '#wpadminbar' ) ).toBeVisible();
}

async function openSettings( page: Page ) {
	const response = await page.goto( new URL( adminPath, baseUrl ).href );
	expect( response?.ok() ).toBeTruthy();
	await expect( page.locator( '#otp-plugin-admin-app' ) ).toBeVisible();
}

test.beforeEach( async ( { page } ) => {
	test.setTimeout( 180_000 );
	page.setDefaultNavigationTimeout( 60_000 );
	await assertLocalTargetResolvesLocally( baseUrl );
	await page.route( '**/*', async ( route ) => {
		const request = route.request();
		const url = new URL( request.url() );
		if ( url.origin !== baseUrl.origin ) {
			await route.abort( 'blockedbyclient' );
			return;
		}

		// These visual tests never save settings, send messages or clear logs.
		const isRestRequest = url.pathname.includes( '/wp-json/' ) ||
			url.searchParams.has( 'rest_route' );
		if ( isRestRequest && ! [ 'GET', 'HEAD', 'OPTIONS' ].includes( request.method() ) ) {
			await route.abort( 'blockedbyclient' );
			return;
		}

		await assertLocalTargetResolvesLocally( baseUrl );
		await route.continue();
	} );
	await login( page );
} );

test( 'kit tokens align admin surfaces at supported viewport widths', async ( { page } ) => {
	await openSettings( page );
	const app = page.locator( '#otp-plugin-admin-app' );
	await expect( page.locator( '#melipayamak-otp-ui-kit-tokens-css' ) ).toHaveCount( 1 );
	expect( await token( page, 'body', '--mp-brand-500' ) ).toBe( '' );

	for ( const width of [ 1440, 1280, 1025, 1024, 768, 390, 360 ] ) {
		await page.setViewportSize( { width, height: 1000 } );
		expect( await token( page, '#otp-plugin-admin-app', '--mp-brand-500' ) ).toBe( brand );
		expect( await token( page, '#otp-plugin-admin-app', '--otp-brand-500' ) ).toBe( brand );
		await expect( app ).toHaveCSS( 'font-size', '14px' );
		const card = app.locator( '#otp-panel-dashboard .otp-app__card' ).first();
		if ( ! await card.isVisible() ) {
			await app.locator( '#otp-tab-dashboard' ).click();
		}
		await expect( card ).toBeVisible();
		await expect( card ).toHaveCSS( 'border-radius', '5px' );
		await expect( card ).toHaveCSS( 'box-shadow', cardShadow );
		expect( await page.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth ) ).toBe( true );
	}

	await page.setViewportSize( { width: 1440, height: 1000 } );
	for ( const id of [ 'general', 'logs', 'advanced' ] ) {
		const tab = app.locator( `#otp-tab-${ id }` );
		await tab.click();
		await expect( tab ).toHaveAttribute( 'aria-selected', 'true' );
		await expect( app.locator( `#otp-panel-${ id }` ) ).toBeVisible();
	}

	await page.goto( new URL( '/wp-admin/index.php', baseUrl ).href );
	await expect( page.locator( '#melipayamak-otp-ui-kit-tokens-css' ) ).toHaveCount( 0 );
	await expect( page.locator( '#melipayamak-otp-admin-css' ) ).toHaveCount( 0 );
	expect( await token( page, 'body', '--mp-brand-500' ) ).toBe( '' );
	expect( await token( page, 'body', '--otp-brand-500' ) ).toBe( '' );
} );

test( 'admin components follow kit dimensions across panels and dialogs', async ( { page } ) => {
	await openSettings( page );
	await page.setViewportSize( { width: 1440, height: 1000 } );
	const app = page.locator( '#otp-plugin-admin-app' );

	const card = app.locator( '#otp-panel-dashboard .otp-app__card' ).first();
	await expect( card ).toHaveCSS( 'border-radius', '5px' );
	await card.hover();
	await expect( card ).toHaveCSS( 'transform', 'none' );

	const saveButton = app.locator( '.otp-app__save-button' );
	await expect( saveButton ).toHaveCSS( 'min-height', '46px' );
	await expect( saveButton ).toHaveCSS( 'border-radius', '50px' );

	await app.locator( '#otp-tab-general' ).click();
	const field = app.locator( '#otp-panel-general .otp-app__input' ).first();
	await expect( field ).toBeVisible();
	await expect( field ).toHaveCSS( 'min-height', '48px' );
	await expect( field ).toHaveCSS( 'border-radius', '3px' );
	await expect( field ).toHaveCSS( 'border-top-color', 'rgb(234, 239, 245)' );

	const dangerButton = app.locator( '#otp-panel-general .otp-app__button--danger' ).first();
	await expect( dangerButton ).toBeEnabled();
	await expect( dangerButton ).toHaveCSS( 'border-radius', '50px' );
	await expect( dangerButton ).toHaveCSS( 'background-color', 'rgb(255, 94, 94)' );

	await app.locator( '#otp-tab-logs' ).click();
	const compactButton = app.getByRole( 'button', { name: 'Log filters' } );
	await expect( compactButton ).toHaveCSS( 'min-height', '38px' );
	await expect( compactButton ).toHaveCSS( 'border-radius', '50px' );
	await expect( compactButton ).toHaveCSS( 'border-top-width', '2px' );
	await expect( compactButton ).toHaveCSS( 'color', 'rgb(106, 200, 71)' );

	await compactButton.click();
	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await expect( dialog ).toHaveClass( /otp-app__modal/ );
	await expect( dialog ).toHaveCSS( 'border-radius', '5px' );

	const filterSelect = dialog.locator( '#otp-logs-filter-severity' );
	await expect( filterSelect ).toHaveCSS( 'min-height', '48px' );
	await expect( filterSelect ).toHaveCSS( 'border-radius', '3px' );

	const applyButton = dialog.locator( '.otp-app__logs-filter-actions .button-primary' );
	await expect( applyButton ).toHaveCSS( 'min-height', '46px' );
	await expect( applyButton ).toHaveCSS( 'border-radius', '50px' );
	await expect( applyButton ).toHaveCSS( 'background-color', 'rgb(106, 200, 71)' );

	const compactReset = dialog.locator( '.otp-app__logs-filter-actions .otp-app__button--compact-secondary' );
	await expect( compactReset ).toHaveCSS( 'min-height', '38px' );
	await expect( compactReset ).toHaveCSS( 'border-radius', '50px' );

	await page.keyboard.press( 'Escape' );
	await expect( dialog ).toHaveCount( 0 );
} );

test( 'admin panels fit desktop and tablet viewports without horizontal overflow', async ( { page } ) => {
	test.setTimeout( 120_000 );
	await openSettings( page );
	const app = page.locator( '#otp-plugin-admin-app' );

	for ( const width of [ 1440, 1280, 768 ] ) {
		await page.setViewportSize( { width, height: 900 } );
		for ( const tabId of [ 'general', 'logs', 'advanced' ] ) {
			const tab = app.locator( `#otp-tab-${ tabId }` );
			if ( ! await tab.isVisible() || ! await tab.isInViewport() ) {
				await app.locator( '.otp-app__mobile-back' ).click();
				await expect( tab ).toBeInViewport();
			}
			await tab.scrollIntoViewIfNeeded();
			await tab.click();
			await expect( app.locator( `#otp-panel-${ tabId }` ) ).toBeVisible();

			const mainOverflow = await app.locator( '.otp-app__main' ).evaluate(
				( element ) => element.scrollWidth - element.clientWidth
			);
			expect( mainOverflow ).toBe( 0 );
			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth - window.innerWidth
				)
			).toBe( 0 );

			if ( tabId === 'logs' && width <= 390 ) {
				await app
					.locator( '.otp-app__logs-toolbar button[aria-haspopup="dialog"]' )
					.click();
				const dialog = page.getByRole( 'dialog' );
				await expect( dialog ).toBeVisible();
				await dialog.evaluate( async ( element ) => {
					const finiteAnimations = element
						.getAnimations( { subtree: true } )
						.filter( ( animation ) => {
							const timing = animation.effect?.getComputedTiming();
							return timing && timing.iterations !== Infinity;
						} );
					await Promise.all(
						finiteAnimations.map( ( animation ) =>
							animation.finished.catch( () => undefined )
						)
					);
				} );
				const bounds = await dialog.evaluate( ( element ) => {
					const rect = element.getBoundingClientRect();
					return {
						left: rect.left,
						right: rect.right,
						top: rect.top,
						bottom: rect.bottom,
					};
				} );
				expect( bounds.left ).toBeGreaterThanOrEqual( 0 );
				expect( bounds.right ).toBeLessThanOrEqual( width );
				expect( bounds.top ).toBeGreaterThanOrEqual( 0 );
				expect( bounds.bottom ).toBeLessThanOrEqual( 900 );
				expect(
					await page.evaluate(
						() => document.documentElement.scrollWidth - window.innerWidth
					)
				).toBe( 0 );
				await page.keyboard.press( 'Escape' );
				await expect( dialog ).toHaveCount( 0 );
			}
		}
	}
} );

test( 'admin panels and log filters fit mobile viewports without horizontal overflow', async ( { page } ) => {
	test.setTimeout( 120_000 );
	await openSettings( page );
	const app = page.locator( '#otp-plugin-admin-app' );

	for ( const width of [ 390, 360 ] ) {
		await page.setViewportSize( { width, height: 900 } );
		for ( const tabId of [ 'general', 'logs', 'advanced' ] ) {
			const tab = app.locator( `#otp-tab-${ tabId }` );
			if ( ! await tab.isVisible() || ! await tab.isInViewport() ) {
				await app.locator( '.otp-app__mobile-back' ).click();
				await expect( tab ).toBeInViewport();
			}
			await tab.scrollIntoViewIfNeeded();
			await tab.click();
			await expect( app.locator( `#otp-panel-${ tabId }` ) ).toBeVisible();

			const mainOverflow = await app.locator( '.otp-app__main' ).evaluate(
				( element ) => element.scrollWidth - element.clientWidth
			);
			expect( mainOverflow ).toBe( 0 );
			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth - window.innerWidth
				)
			).toBe( 0 );

			if ( tabId === 'logs' && width <= 390 ) {
				await app
					.locator( '.otp-app__logs-toolbar button[aria-haspopup="dialog"]' )
					.click();
				const dialog = page.getByRole( 'dialog' );
				await expect( dialog ).toBeVisible();
				await dialog.evaluate( async ( element ) => {
					const finiteAnimations = element
						.getAnimations( { subtree: true } )
						.filter( ( animation ) => {
							const timing = animation.effect?.getComputedTiming();
							return timing && timing.iterations !== Infinity;
						} );
					await Promise.all(
						finiteAnimations.map( ( animation ) =>
							animation.finished.catch( () => undefined )
						)
					);
				} );
				const bounds = await dialog.evaluate( ( element ) => {
					const rect = element.getBoundingClientRect();
					return {
						left: rect.left,
						right: rect.right,
						top: rect.top,
						bottom: rect.bottom,
					};
				} );
				expect( bounds.left ).toBeGreaterThanOrEqual( 0 );
				expect( bounds.right ).toBeLessThanOrEqual( width );
				expect( bounds.top ).toBeGreaterThanOrEqual( 0 );
				expect( bounds.bottom ).toBeLessThanOrEqual( 900 );
				expect(
					await page.evaluate(
						() => document.documentElement.scrollWidth - window.innerWidth
					)
				).toBe( 0 );
				await page.keyboard.press( 'Escape' );
				await expect( dialog ).toHaveCount( 0 );
			}
		}
	}
} );

test( 'reset dialog inherits tokens outside the app and restores keyboard focus', async ( { page } ) => {
	await openSettings( page );
	const app = page.locator( '#otp-plugin-admin-app' );
	const trigger = app.locator( '#otp-panel-dashboard .otp-app__panel-actions button' ).last();
	await trigger.focus();
	await trigger.press( 'Enter' );
	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await expect( dialog ).toHaveClass( /otp-app__modal/ );
	expect( await dialog.evaluate( ( element ) => Boolean( element.closest( '#otp-plugin-admin-app' ) ) ) ).toBe( false );
	expect( await token( page, '.otp-app__modal', '--mp-brand-500' ) ).toBe( brand );
	await expect( dialog.locator( '.otp-app__modal-actions button' ).first() ).toBeVisible();
	await page.keyboard.press( 'Escape' );
	await expect( dialog ).toHaveCount( 0 );
	await expect( trigger ).toBeFocused();
	const focusStyle = await trigger.evaluate( ( element ) => {
		const style = getComputedStyle( element );
		return { visible: element.matches( ':focus-visible' ), outline: style.outlineStyle, shadow: style.boxShadow };
	} );
	expect( focusStyle.visible ).toBe( true );
	expect( focusStyle.outline !== 'none' || focusStyle.shadow !== 'none' ).toBe( true );
	expect( await token( page, 'body', '--mp-brand-500' ) ).toBe( '' );
} );

test( 'log filter portal consumes tokens without changing filter state', async ( { page } ) => {
	await openSettings( page );
	const app = page.locator( '#otp-plugin-admin-app' );
	await app.locator( '#otp-tab-logs' ).click();
	const trigger = app.locator( '.otp-app__logs-toolbar button[aria-haspopup=dialog]' );
	await trigger.click();
	const dialog = page.getByRole( 'dialog' );
	await expect( dialog ).toBeVisible();
	await expect( dialog ).toHaveClass( /otp-app__modal/ );
	await expect( dialog ).toHaveClass( /otp-app__logs-filter-modal/ );
	expect( await token( page, '.otp-app__logs-filter-modal', '--mp-brand-500' ) ).toBe( brand );
	await expect( dialog.locator( '#otp-logs-filter-severity' ) ).toHaveValue( '' );
	await page.keyboard.press( 'Escape' );
	await expect( dialog ).toHaveCount( 0 );
	await expect( trigger ).toBeFocused();
	await expect( trigger ).toHaveAttribute( 'aria-expanded', 'false' );
} );

test( 'Jalali calendar body portal inherits kit tokens independently of the filter dialog', async ( { page } ) => {
	// Exercise the site-locale branch without changing the WordPress site option
	// or user preferences. The server still supplies the actual admin screen.
	await page.route( '**/wp-admin/admin.php?page=melipayamak-otp', async ( route ) => {
		const response = await route.fetch();
		const html = await response.text();
		const localizedHtml = html.replace( /"siteLocale":"[^"]+"/, '"siteLocale":"fa-IR"' );
		expect( localizedHtml ).toContain( '"siteLocale":"fa-IR"' );
		await route.fulfill( { response, body: localizedHtml } );
	} );
	await openSettings( page );
	const app = page.locator( '#otp-plugin-admin-app' );
	await app.locator( '#otp-tab-logs' ).click();
	await app.locator( '.otp-app__logs-toolbar button[aria-haspopup=dialog]' ).click();
	const dialog = page.getByRole( 'dialog' );
	const trigger = dialog.locator( '#otp-logs-filter-date-from' );
	await trigger.click();
	const calendar = page.locator( '#otp-logs-filter-date-from-calendar' );
	await expect( calendar ).toBeVisible();
	expect( await calendar.evaluate( ( element ) => Boolean( element.closest( '.otp-app__modal' ) ) ) ).toBe( false );
	expect( await calendar.evaluate( ( element ) => Boolean( element.closest( '.otp-app__logs-filter-modal' ) ) ) ).toBe( true );
	expect( await token( page, '#otp-logs-filter-date-from-calendar', '--mp-brand-500' ) ).toBe( brand );
	expect( await token( page, '#otp-logs-filter-date-from-calendar', '--otp-brand-500' ) ).toBe( brand );
	await expect( calendar ).toHaveCSS( 'direction', 'rtl' );
	await page.keyboard.press( 'Escape' );
	await expect( calendar ).toHaveCount( 0 );
	await expect( dialog ).toBeVisible();
	await expect( trigger ).toBeFocused();
	await page.keyboard.press( 'Escape' );
	await expect( dialog ).toHaveCount( 0 );
} );

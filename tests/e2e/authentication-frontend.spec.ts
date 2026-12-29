import { expect, test } from '@playwright/test';
import {
	assertLocalTargetResolvesLocally,
	getLocalBaseUrl,
} from './local-target';

const baseUrl = getLocalBaseUrl();
const pageId = process.env.WP_E2E_PAGE_ID;
const landingPageId = process.env.WP_E2E_LANDING_PAGE_ID;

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

test( 'renders shortcode instances through the real WordPress frontend', async ( {
	page,
} ) => {
	test.skip( ! pageId, 'WP_E2E_PAGE_ID is provided by the wp-env fixture setup.' );

	await page.setViewportSize( { width: 1280, height: 900 } );

	const frontendUrl = new URL(
		`/?page_id=${ encodeURIComponent( pageId as string ) }`,
		baseUrl
	);
	const response = await page.goto( frontendUrl.href );
	const responseBody = await response?.text();

	expect(
		response?.ok(),
		`Frontend request failed: ${ response?.status() ?? 'no response' } at ${ page.url() }. ${ ( responseBody ?? '' ).slice( 0, 1200 ) }`
	).toBeTruthy();

	const forms = page.locator( '.mp-otp-auth' );
	await expect( forms ).toHaveCount( 3 );
	await expect( forms.nth( 0 ).locator( '[data-otp-auth-form]' ) ).toHaveCount( 1 );
	await expect( forms.nth( 0 ).locator( 'input[type="tel"]:visible' ) ).toBeVisible();

	const customizedForm = forms.nth( 1 );
	await expect( customizedForm ).toHaveClass( /mp-otp-auth--template-snapp/ );
	await expect( customizedForm.locator( '[data-otp-auth-form]' ) ).toHaveCount( 1 );

	const customizedWidth = await customizedForm.evaluate(
		( element ) => getComputedStyle( element ).getPropertyValue( '--mp-otp-width' ).trim()
	);
	expect( customizedWidth ).toBe( '620px' );


	const occasionForm = forms.nth( 2 );
	await expect( occasionForm ).toHaveAttribute( 'data-template-id', 'occasion' );
	await expect( occasionForm.locator( '.mp-otp-auth__occasion-art' ) ).toBeVisible();
	await expect( occasionForm ).toHaveClass( /mp-otp-auth--align-right/ );
	await expect( occasionForm.locator( '.mp-otp-auth__brand' ) ).toHaveCount( 0 );
	await expect( occasionForm.locator( '[data-auth-tab]' ) ).toHaveCount( 0 );
	await expect( occasionForm.locator( '.mp-otp-auth__copyright' ) ).toHaveText( 'Occasion E2E' );
	const occasionStyles = await occasionForm.evaluate( ( element ) => {
		const styles = getComputedStyle( element );
		return {
			background: styles.getPropertyValue( '--mp-otp-bg' ).trim(),
			text: styles.getPropertyValue( '--mp-otp-text' ).trim(),
			accent: styles.getPropertyValue( '--mp-otp-accent' ).trim(),
			border: styles.getPropertyValue( '--mp-otp-border' ).trim(),
			radius: styles.getPropertyValue( '--mp-otp-radius' ).trim(),
			width: styles.getPropertyValue( '--mp-otp-width' ).trim(),
			spacing: styles.getPropertyValue( '--mp-otp-spacing' ).trim(),
			fontSize: styles.getPropertyValue( '--mp-otp-font-size' ).trim(),
		};
	} );
	const occasionFieldBorder = await occasionForm.locator( 'input[id^="mp-otp-phone-login-"]' ).evaluate(
		( element ) => getComputedStyle( element ).borderTopColor
	);
	const occasionActionBackground = await occasionForm.locator( 'button.mp-otp-auth__submit:not([data-recovery-submit])' ).evaluate(
		( element ) => getComputedStyle( element ).backgroundColor
	);
	expect( occasionFieldBorder ).toBe( 'rgb(68, 85, 102)' );
	expect( occasionActionBackground ).toBe( 'rgb(204, 51, 68)' );
	expect( occasionStyles ).toEqual( {
		background: '#112233',
		text: '#eeeeee',
		accent: '#cc3344',
		border: '#445566',
		radius: '18px',
		width: '640px',
		spacing: '24px',
		fontSize: '18px',
	} );

	const authenticationStylesheetLoaded = await page.evaluate( () =>
		Array.from( document.styleSheets ).some( ( stylesheet ) =>
			stylesheet.href?.includes( 'authentication-form.css' )
		)
	);
	expect( authenticationStylesheetLoaded ).toBe( true );
} );


test( 'landing page shell preserves saved Styles width against block-theme constraints', async ( {
	page,
} ) => {
	test.skip(
		! landingPageId,
		'WP_E2E_LANDING_PAGE_ID is provided by the wp-env fixture setup.'
	);

	const response = await page.goto(
		new URL( `/?page_id=${ encodeURIComponent( landingPageId as string ) }`, baseUrl ).href
	);
	expect(
		response?.ok(),
		`Landing page request failed: ${ response?.status() ?? 'no response' }`
	).toBeTruthy();

	await expect( page.locator( 'body' ) ).toHaveClass( /mp-otp-authentication-page/ );
	const landingMain = page.locator( '.mp-otp-authentication-page__main' );
	if ( 0 === await landingMain.count() ) {
		const diagnostic = await page.locator( 'body' ).evaluate( ( body ) => ( {
			className: body.className,
			markup: body.innerHTML.slice( 0, 5000 ),
		} ) );
		console.log( '[landing-page-render-diagnostic]', JSON.stringify( diagnostic ) );
	}
	await expect( landingMain ).toBeVisible();
	await expect( page.locator( '.mp-otp-authentication-page__content .wp-block-post-content' ) ).toBeVisible();

	// Simulate common block-theme constraints and broad theme layout rules.
	await page.addStyleTag( {
		content: `
			body { margin: 8px !important; padding: 24px !important; }
			main { display: block !important; min-height: 0 !important; padding: 0 !important; }
			.wp-block-post-content {
				width: 650px !important;
				max-width: 650px !important;
				margin-inline: auto !important;
			}
		`,
	} );

	const form = page.locator( '.mp-otp-auth' ).first();
	await expect( form ).toHaveClass( /mp-otp-auth--unified/ );

	for ( const direction of [ 'ltr', 'rtl' ] ) {
		await page.evaluate( ( dir ) => {
			document.documentElement.dir = dir;
		}, direction );

		for ( const viewportWidth of [ 1440, 768, 390, 360, 320 ] ) {
			await page.setViewportSize( { width: viewportWidth, height: 900 } );

			const metrics = await page.evaluate( () => {
				const main = document.querySelector( '.mp-otp-authentication-page__main' );
				const content = document.querySelector( '.mp-otp-authentication-page__content' );
				const postContent = document.querySelector( '.wp-block-post-content' );
				const formElement = document.querySelector( '.mp-otp-auth' );
				if ( ! main || ! content || ! postContent || ! formElement ) {
					throw new Error( 'Landing page layout elements are missing.' );
				}
				const mainRect = main.getBoundingClientRect();
				const contentRect = content.getBoundingClientRect();
				const formRect = formElement.getBoundingClientRect();
				const mainStyle = getComputedStyle( main );
				return {
					mainDisplay: mainStyle.display,
					mainMinHeight: mainStyle.minHeight,
					contentWidth: contentRect.width,
					formWidth: formRect.width,
					formCenter: formRect.left + formRect.width / 2,
					contentCenter: contentRect.left + contentRect.width / 2,
					documentWidth: document.documentElement.clientWidth,
					documentScrollWidth: document.documentElement.scrollWidth,
					formVariable: getComputedStyle( formElement ).getPropertyValue( '--mp-otp-width' ).trim(),
				};
			} );

			expect( metrics.mainDisplay ).toBe( 'grid' );
			expect( metrics.mainMinHeight ).not.toBe( '0px' );
			expect( metrics.formVariable ).toBe( '720px' );
			expect( Math.abs( metrics.formCenter - metrics.contentCenter ) ).toBeLessThanOrEqual( 1 );
			expect( metrics.documentScrollWidth ).toBeLessThanOrEqual( metrics.documentWidth );
			expect( metrics.formWidth ).toBeLessThanOrEqual( metrics.contentWidth );
		}
	}

	await page.setViewportSize( { width: 1440, height: 900 } );
	const desktopWidth = await form.evaluate( ( element ) => element.getBoundingClientRect().width );
	expect( desktopWidth ).toBeCloseTo( 720, 0 );

	const shellStylesheetLoaded = await page.evaluate( () =>
		Array.from( document.styleSheets ).some( ( stylesheet ) =>
			stylesheet.href?.includes( 'authentication-landing-page.css' )
		)
	);
	expect( shellStylesheetLoaded ).toBe( true );
} );

import { expect, test } from '@playwright/test';
import {
	assertLocalTargetResolvesLocally,
	getLocalBaseUrl,
} from './local-target';

const baseUrl = getLocalBaseUrl();
const pageId = process.env.WP_E2E_PAGE_ID;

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
	await expect( forms.nth( 0 ).locator( 'input[type="tel"]' ) ).toBeVisible();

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
	const occasionFieldBorder = await occasionForm.locator( '[name="phone"]' ).evaluate(
		( element ) => getComputedStyle( element ).borderTopColor
	);
	const occasionActionBackground = await occasionForm.locator( '.mp-otp-auth__submit' ).evaluate(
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

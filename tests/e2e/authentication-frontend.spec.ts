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
	await page.goto( `index.php?page_id=${ pageId }` );

	const forms = page.locator( '.mp-otp-auth' );
	await expect( forms ).toHaveCount( 2 );
	await expect( forms.nth( 0 ).locator( '[data-otp-auth-form]' ) ).toHaveCount( 1 );
	await expect( forms.nth( 0 ).locator( 'input[type="tel"]' ) ).toBeVisible();

	const customizedForm = forms.nth( 1 );
	await expect( customizedForm ).toHaveClass( /mp-otp-auth--template-snapp/ );
	await expect( customizedForm.locator( '[data-otp-auth-form]' ) ).toHaveCount( 1 );

	const customizedWidth = await customizedForm.evaluate(
		( element ) => getComputedStyle( element ).getPropertyValue( '--mp-otp-width' ).trim()
	);
	expect( customizedWidth ).toBe( '620px' );

	const authenticationStylesheetLoaded = await page.evaluate( () =>
		Array.from( document.styleSheets ).some( ( stylesheet ) =>
			stylesheet.href?.includes( 'authentication-form.css' )
		)
	);
	expect( authenticationStylesheetLoaded ).toBe( true );
} );

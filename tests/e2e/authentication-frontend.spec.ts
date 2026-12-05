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

	const restUrl = new URL(
		`/wp-json/wp/v2/pages/${ encodeURIComponent( pageId as string ) }`,
		baseUrl
	);
	const restResponse = await page.request.get( restUrl.href );
	const restBody = await restResponse.text();

	expect(
		restResponse.ok(),
		`WordPress HTTP REST could not find the published E2E page: ${ restResponse.status() }. ${ restBody.slice( 0, 1000 ) }`
	).toBeTruthy();

	const restPage = JSON.parse( restBody ) as {
		content?: { rendered?: string };
	};
	expect( restPage.content?.rendered ).toContain( '[melipayamak_otp_auth]' );

	const blogHeaderUrl = new URL(
		`/wp-blog-header.php?page_id=${ encodeURIComponent( pageId as string ) }`,
		baseUrl
	);
	const blogHeaderResponse = await page.request.get( blogHeaderUrl.href );
	const blogHeaderBody = await blogHeaderResponse.text();
	console.log(
		`[e2e] Direct wp-blog-header.php response: ${ blogHeaderResponse.status() }, authentication markup: ${ blogHeaderBody.includes( 'mp-otp-auth' ) }`
	);

	const frontendUrl = new URL(
		`/index.php?page_id=${ encodeURIComponent( pageId as string ) }`,
		baseUrl
	);
	const response = await page.goto( frontendUrl.href );
	const responseBody = await response?.text();

	expect(
		response?.ok(),
		`Frontend request failed: ${ response?.status() ?? 'no response' } at ${ page.url() }. Response: ${ ( responseBody ?? '' ).slice( 0, 1200 ) }`
	).toBeTruthy();

	const forms = page.locator( '.mp-otp-auth' );
	const formCount = await forms.count();

	if ( formCount !== 2 ) {
		const documentHtml = await page.content();
		throw new Error(
			`Expected two rendered authentication forms but found ${ formCount }. URL: ${ page.url() }. Response body: ${ documentHtml.slice( 0, 2400 ) }`
		);
	}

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

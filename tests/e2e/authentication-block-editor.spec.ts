import { expect, test } from '@playwright/test';
import {
	assertLocalTargetResolvesLocally,
	getLocalBaseUrl,
} from './local-target';

const baseUrl = getLocalBaseUrl();
const blockPageId = process.env.WP_E2E_BLOCK_PAGE_ID;

async function openStylesAndLayoutPanel( page ) {
	const stylesTab = page.getByRole( 'tab', { name: 'Styles' } );

	await expect( stylesTab ).toBeVisible();

	if ( ( await stylesTab.getAttribute( 'aria-selected' ) ) !== 'true' ) {
		await stylesTab.click();
	}

	await expect( stylesTab ).toHaveAttribute( 'aria-selected', 'true' );

	const panelToggle = page.getByRole( 'button', { name: 'Layout and shape' } );
	await expect( panelToggle ).toBeVisible();

	if ( ( await panelToggle.getAttribute( 'aria-expanded' ) ) !== 'true' ) {
		await panelToggle.click();
	}

	await expect( panelToggle ).toHaveAttribute( 'aria-expanded', 'true' );
	await expect(
		page.getByRole( 'spinbutton', { name: 'Form width' } )
	).toBeVisible();
}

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

test( 'authentication block preview selects its own inspector and remains non-interactive', async ( {
	page,
} ) => {
	test.skip(
		! blockPageId,
		'WP_E2E_BLOCK_PAGE_ID is provided by the wp-env fixture setup.'
	);

	await page.goto( new URL( '/wp-login.php', baseUrl ).href );
	await page.locator( '#user_login' ).fill( process.env.WP_ADMIN_USERNAME as string );
	await page.locator( '#user_pass' ).fill( process.env.WP_ADMIN_PASSWORD as string );
	await Promise.all( [
		page.waitForURL( ( url ) => url.pathname.includes( '/wp-admin/' ) ),
		page.locator( '#wp-submit' ).click(),
	] );
	// Confirm WordPress has established an authenticated admin session before
	// navigating directly to the editor; URL transition alone can be transient.
	await expect( page.locator( '#wpadminbar' ) ).toBeVisible();

	const editorUrl = new URL(
		`/wp-admin/post.php?post=${ encodeURIComponent( blockPageId as string ) }&action=edit`,
		baseUrl
	);
	const response = await page.goto( editorUrl.href );
	await expect( page ).toHaveURL( /\/wp-admin\/post\.php/ );
	expect(
		response?.ok(),
		`Block editor request failed: ${ response?.status() ?? 'no response' }`
	).toBeTruthy();

	// Gutenberg can render the block canvas in an iframe or directly in the
	// editor document, depending on the installed WordPress version.
	const blockSelector =
		'[data-type="melipayamak-otp/authentication"]';
	const getEditorBlocks = async () => {
		for ( const frame of page.frames() ) {
			const frameBlocks = frame.locator( blockSelector );
			if ( ( await frameBlocks.count() ) === 2 ) {
				return frameBlocks;
			}
		}

		return page.locator( blockSelector );
	};

	const getMaxEditorBlockCount = async () => {
		const frameCounts = await Promise.all(
			page.frames().map( ( frame ) =>
				frame.locator( blockSelector ).count()
			)
		);
		frameCounts.push( await page.locator( blockSelector ).count() );

		return Math.max( ...frameCounts );
	};

	// A fresh wp-env install can show Gutenberg's first-run welcome guide.
	// Dismiss it before waiting for or interacting with the editor canvas.
	const welcomeGuideOverlay = page.locator( '.components-modal__screen-overlay' );
	await expect
		.poll(
			async () =>
				( await welcomeGuideOverlay.isVisible().catch( () => false ) ) ||
				( await getMaxEditorBlockCount() ) === 2,
			{ timeout: 15000 }
		)
		.toBe( true );

	if ( await welcomeGuideOverlay.isVisible().catch( () => false ) ) {
		await page.keyboard.press( 'Escape' );
		await expect( welcomeGuideOverlay ).toBeHidden();
	}

	await expect
		.poll( getMaxEditorBlockCount, { timeout: 15000 } )
		.toBe( 2 );

	const blocks = await getEditorBlocks();
	await expect( blocks ).toHaveCount( 2, { timeout: 10000 } );

	for ( const title of [
		'Form and registration',
		'Logo and branding',
		'Copyright and attribution',
		'Colors',
		'Layout and shape',
		'Typography and spacing',
	] ) {
		console.log(
			`Authentication inspector title DOM (${ title }):`,
			JSON.stringify(
				await page.getByText( title, { exact: true } ).evaluateAll(
					( elements ) =>
						elements.map( ( element ) => ( {
							element: element.outerHTML,
							parent: element.parentElement?.outerHTML,
							grandparent: element.parentElement?.parentElement?.outerHTML,
						} ) )
				),
				null,
				2
			)
		);
	}
	console.log(
		'Authentication editor frame data-icon nodes:',
		JSON.stringify(
			await Promise.all(
				page.frames().map( ( frame ) =>
					frame.locator( '[data-icon]' ).evaluateAll(
						( elements ) => elements.map( ( element ) => element.outerHTML )
					)
				)
			),
			null,
			2
		)
	);
	await expect(
		page.locator( '.otp-auth-block__icon[data-icon]' )
	).toHaveCount( 6 );
	await expect(
		page.locator( '.components-button__icon[data-icon]' )
	).toHaveCount( 0 );

	const firstBlock = blocks.nth( 0 );
	const secondBlock = blocks.nth( 1 );
	const firstPreview = firstBlock.locator( '.otp-auth-block__preview' );
	const secondPreview = secondBlock.locator( '.otp-auth-block__preview' );
	await expect( firstPreview ).toHaveAttribute( 'inert', '' );
	await expect( firstPreview ).toHaveAttribute( 'aria-hidden', 'true' );
	await expect( secondPreview ).toHaveAttribute( 'inert', '' );
	await expect( secondPreview ).toHaveAttribute( 'aria-hidden', 'true' );

	// The click lands on the block wrapper because the server-rendered preview is inert.
	await firstBlock.click( { position: { x: 32, y: 32 } } );
	await expect( firstBlock ).toHaveClass( /is-selected/ );
	await expect( secondBlock ).not.toHaveClass( /is-selected/ );
	await expect(
		page.getByText( 'Form and registration', { exact: true } )
	).toBeVisible();

	const settingsSections = [
		{ title: 'Form and registration', icon: 'user', asset: 'user.svg' },
		{ title: 'Logo and branding', icon: 'photo', asset: 'photo.svg' },
		{
			title: 'Copyright and attribution',
			icon: 'rosette-discount-check',
			asset: 'rosette-discount-check.svg',
		},
	];
	for ( const section of settingsSections ) {
		const panelButton = page.getByRole( 'button', {
			name: section.title,
		} );
		const panelIcon = panelButton.locator( '[data-icon]' );

		await expect( panelButton ).toBeVisible();
		await expect( panelIcon ).toHaveCount( 1 );
		await expect( panelIcon ).toBeVisible();
		await expect( panelIcon ).toHaveAttribute( 'data-icon', section.icon );
		await expect( panelIcon ).toHaveCSS(
			'mask-image',
			/data:image\/svg\+xml/
		);
	}

	await openStylesAndLayoutPanel( page );

	const styleSections = [
		{ title: 'Colors', icon: 'palette', asset: 'palette.svg' },
		{
			title: 'Layout and shape',
			icon: 'layout-dashboard',
			asset: 'layout-dashboard.svg',
		},
		{
			title: 'Typography and spacing',
			icon: 'typography',
			asset: 'typography.svg',
		},
	];
	for ( const section of styleSections ) {
		const panelButton = page.getByRole( 'button', {
			name: section.title,
		} );
		const panelIcon = panelButton.locator( '[data-icon]' );

		await expect( panelButton ).toBeVisible();
		await expect( panelIcon ).toHaveCount( 1 );
		await expect( panelIcon ).toBeVisible();
		await expect( panelIcon ).toHaveAttribute( 'data-icon', section.icon );
		await expect( panelIcon ).toHaveCSS(
			'mask-image',
			/data:image\/svg\+xml/
		);
	}
	await expect( page.getByRole( 'spinbutton', { name: 'Form width' } ) ).toHaveValue( '640' );

	// Focusing a block wrapper from the keyboard also transfers block selection.
	await firstBlock.focus();
	await expect( firstBlock ).toHaveClass( /is-selected/ );
} );

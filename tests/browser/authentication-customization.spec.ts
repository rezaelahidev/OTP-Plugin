import { expect, test } from '@playwright/test';
import path from 'node:path';

const authenticationStylesheet = path.resolve(
	process.cwd(),
	'assets/css/authentication-form.css'
);

const customizedForm = `
	<div
		id="customized-auth"
		class="mp-otp-auth mp-otp-auth--unified mp-otp-auth--template-basic mp-otp-auth--align-right"
		dir="rtl"
		style="
			--mp-otp-bg: #f8fafc;
			--mp-otp-text: #202833;
			--mp-otp-accent: #1769aa;
			--mp-otp-border: #d7dce2;
			--mp-otp-radius: 18px;
			--mp-otp-width: 620px;
			--mp-otp-spacing: 24px;
			--mp-otp-font-size: 18px;
		"
	>
		<div class="mp-otp-auth__brand">
			<img class="mp-otp-auth__logo" src="https://example.test/logo.png" alt="MeliPayamak">
		</div>
		<form class="mp-otp-auth__form">
			<div class="mp-otp-auth__field">
				<label for="customized-phone">Phone</label>
				<input id="customized-phone" name="phone" type="tel" placeholder=" ">
			</div>
			<button class="mp-otp-auth__submit" type="submit">Continue</button>
		</form>
		<footer class="mp-otp-auth__copyright">Custom copyright</footer>
	</div>
`;

test( 'Yalda occasion decoration is non-interactive and honors reduced motion', async ( {
	page,
} ) => {
	await page.emulateMedia( { reducedMotion: 'reduce' } );
	await page.setContent( `
		<div class="mp-otp-auth mp-otp-auth--template-occasion">
			<div class="mp-otp-auth__occasion-art" aria-hidden="true">
				<svg class="mp-otp-auth__yalda-scene" viewBox="0 0 640 220" focusable="false">
					<path class="yalda-leaf" d="M32 0C92 5 118 36 126 78 75 79 42 49 32 0Z" />
					<path class="yalda-star" d="m300 36 5 12 12 5-12 5-5 12-5-12-12-5 12-5Z" />
				</svg>
			</div>
			<form class="mp-otp-auth__form"><input aria-label="Phone"><button class="mp-otp-auth__submit">Continue</button></form>
		</div>
	` );
	await page.addStyleTag( { path: authenticationStylesheet } );

	const decoration = await page.locator( '.mp-otp-auth__occasion-art' ).evaluate( ( element ) => {
		const root = element.closest( '.mp-otp-auth' );
		const shape = element.querySelector( '.yalda-leaf' );
		return {
			pointerEvents: getComputedStyle( element ).pointerEvents,
			ariaHidden: element.getAttribute( 'aria-hidden' ),
			animationName: shape ? getComputedStyle( shape ).animationName : '',
			rootPosition: root ? getComputedStyle( root ).position : '',
		};
	} );

	expect( decoration ).toEqual( {
		pointerEvents: 'none',
		ariaHidden: 'true',
		animationName: 'none',
		rootPosition: 'relative',
	} );
	await expect( page.getByLabel( 'Phone' ) ).toBeVisible();
	await expect( page.getByRole( 'button', { name: 'Continue' } ) ).toBeVisible();
} );

test( 'shared templates animate revealed steps and pending submission feedback', async ( {
	page,
} ) => {
	await page.setContent( `
		<div class="mp-otp-auth mp-otp-auth--template-basic">
			<section class="mp-otp-auth__panel"><p>Login panel</p></section>
			<form class="mp-otp-auth__form" aria-busy="true">
				<button class="mp-otp-auth__submit" type="submit">Continue</button>
			</form>
		</div>
	` );
	await page.addStyleTag( { path: authenticationStylesheet } );

	const feedback = await page.locator( '.mp-otp-auth' ).evaluate( ( root ) => {
		const panel = root.querySelector( '.mp-otp-auth__panel' );
		const button = root.querySelector( '.mp-otp-auth__submit' );
		return {
			panelAnimation: panel ? getComputedStyle( panel ).animationName : '',
			spinnerAnimation: button
				? getComputedStyle( button, '::after' ).animationName
				: '',
		};
	} );

	expect( feedback ).toEqual( {
		panelAnimation: 'mp-otp-auth-enter',
		spinnerAnimation: 'mp-otp-auth-spin',
	} );
} );

test( 'applies every resolved presentation CSS value to the frontend form', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 1280, height: 900 } );
	await page.setContent( customizedForm );
	await page.addStyleTag( { path: authenticationStylesheet } );
	// The fixture is inserted before its stylesheet, so allow the declared border transition to settle.
	await expect
		.poll( () => page.locator( '#customized-phone' ).evaluate( ( input ) => getComputedStyle( input ).borderTopColor ) )
		.toBe( 'rgb(215, 220, 226)' );

	const presentation = await page.locator( '#customized-auth' ).evaluate(
		( element ) => {
			const root = getComputedStyle( element );
			const form = element.querySelector( '.mp-otp-auth__form' );
			const input = element.querySelector( '.mp-otp-auth__field input' );
			const button = element.querySelector( 'button' );

			return {
				width: root.width,
				maxWidth: root.maxWidth,
				borderRadius: root.borderRadius,
				fontSize: root.fontSize,
				backgroundColor: root.backgroundColor,
				color: root.color,
				marginInlineStart: Number.parseFloat( root.marginInlineStart ),
				marginInlineEnd: Number.parseFloat( root.marginInlineEnd ),
				formGap: form ? getComputedStyle( form ).rowGap : '',
				inputBorderColor: input ? getComputedStyle( input ).borderTopColor : '',
				buttonColor: button ? getComputedStyle( button ).backgroundColor : '',
				logoVisible: Boolean( element.querySelector( '.mp-otp-auth__logo' ) ),
				copyright: element.querySelector( '.mp-otp-auth__copyright' )?.textContent,
			};
		}
	);

	const { marginInlineStart, marginInlineEnd, ...presentationValues } = presentation;

	expect( presentationValues ).toEqual( {
		width: '620px',
		maxWidth: '100%',
		borderRadius: '18px',
		fontSize: '18px',
		backgroundColor: 'rgb(248, 250, 252)',
		color: 'rgb(32, 40, 51)',
		formGap: '24px',
		inputBorderColor: 'rgb(215, 220, 226)',
		buttonColor: 'rgb(23, 105, 170)',
		logoVisible: true,
		copyright: 'Custom copyright',
	} );
	expect( marginInlineStart ).toBe( 0 );
	expect( marginInlineEnd ).toBeGreaterThan( 0 );
} );

test( 'keeps per-instance styles isolated and responsive on narrow viewports', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 375, height: 812 } );
	await page.setContent( `
		<div
			class="mp-otp-auth mp-otp-auth--template-basic"
			style="--mp-otp-width: 620px; --mp-otp-accent: #1769aa;"
		>
			<form class="mp-otp-auth__form"><button class="mp-otp-auth__submit">First</button></form>
		</div>
		<div
			class="mp-otp-auth mp-otp-auth--template-snapp"
			style="--mp-otp-width: 320px; --mp-otp-accent: #16a34a;"
		>
			<form class="mp-otp-auth__form"><button class="mp-otp-auth__submit">Second</button></form>
		</div>
	` );
	await page.addStyleTag( { path: authenticationStylesheet } );

	const forms = await page.locator( '.mp-otp-auth' ).evaluateAll( ( elements ) =>
		elements.map( ( element ) => {
			const root = getComputedStyle( element );
			const button = element.querySelector( 'button' );
			return {
				width: element.getBoundingClientRect().width,
				configuredWidth: root.getPropertyValue( '--mp-otp-width' ).trim(),
				accent: button ? getComputedStyle( button ).backgroundColor : '',
			};
		} )
	);

	expect( forms[ 0 ].configuredWidth ).toBe( '620px' );
	expect( forms[ 1 ].configuredWidth ).toBe( '320px' );
	expect( forms[ 0 ].accent ).toBe( 'rgb(23, 105, 170)' );
	expect( forms[ 1 ].accent ).toBe( 'rgb(22, 163, 74)' );
	expect( forms[ 0 ].width ).toBeLessThanOrEqual( 359 );
	expect( forms[ 1 ].width ).toBeLessThanOrEqual( 359 );
} );


const landingPageStylesheet = path.resolve(
	process.cwd(),
	'assets/css/authentication-landing-page.css'
);

test( 'landing shell centers classic and block-theme content wrappers inside the viewport', async ( {
	page,
} ) => {
	await page.setContent( `
		<!doctype html>
		<html>
		<head>
			<style>
				/* Representative constrained layout rules emitted by block themes. */
				.wp-site-blocks { width: 800px; max-width: 100%; margin: 0 auto; padding: 24px; }
				.is-layout-constrained > :where(:not(.alignleft):not(.alignright):not(.alignfull)) {
					max-width: 650px;
					margin-inline: auto;
				}
			</style>
		</head>
		<body>
			<div class="wp-site-blocks">
				<main class="wp-block-group alignfull is-layout-constrained mp-otp-authentication-page__main">
					<div class="wp-block-group mp-otp-authentication-page__content">
						<div class="wp-block-post-content is-layout-constrained">
							<div id="gutenberg-block" class="wp-block-group" dir="rtl">Gutenberg authentication block</div>
							<div id="elementor-widget" class="elementor" dir="ltr"><div class="elementor-widget-container">Elementor authentication widget</div></div>
							<p id="shortcode-output" class="wp-block-shortcode">Shortcode authentication output</p>
						</div>
					</div>
				</main>
			</div>
		</body>
		</html>
	` );
	await page.addStyleTag( { path: landingPageStylesheet } );

	for ( const viewport of [
		{ width: 1440, height: 900 },
		{ width: 768, height: 1024 },
		{ width: 375, height: 812 },
		{ width: 320, height: 640 },
	] ) {
		await page.setViewportSize( viewport );
		const layout = await page.evaluate( () => {
			const main = document.querySelector( '.mp-otp-authentication-page__main' );
			const content = document.querySelector( '.mp-otp-authentication-page__content' );
			const postContent = document.querySelector( '.wp-block-post-content' );
			const elements = [ 'gutenberg-block', 'elementor-widget', 'shortcode-output' ].map( ( id ) => {
				const element = document.getElementById( id );
				if ( ! element ) {
					throw new Error( 'A block-theme content fixture is missing.' );
				}
				const rect = element.getBoundingClientRect();
				return { center: rect.left + rect.width / 2, width: rect.width };
			} );
			if ( ! main || ! content || ! postContent ) {
				throw new Error( 'Block-theme template wrappers are incomplete.' );
			}
			const mainRect = main.getBoundingClientRect();
			const contentRect = content.getBoundingClientRect();
			const postContentRect = postContent.getBoundingClientRect();
			return {
				mainLeft: mainRect.left,
				mainWidth: mainRect.width,
				mainHeight: mainRect.height,
				contentLeft: contentRect.left,
				contentRight: contentRect.right,
				contentWidth: contentRect.width,
				contentTop: contentRect.top,
				contentBottom: contentRect.bottom,
				postContentWidth: postContentRect.width,
				elements,
				scrollWidth: document.documentElement.scrollWidth,
			};
		} );

		expect( layout.mainLeft ).toBeCloseTo( 0, 0 );
		expect( layout.mainWidth ).toBeCloseTo( viewport.width, 0 );
		expect( layout.mainHeight ).toBeGreaterThanOrEqual( viewport.height );
		expect( Math.abs( layout.contentLeft + layout.contentRight - viewport.width ) ).toBeLessThanOrEqual( 2 );
		expect( layout.postContentWidth ).toBeCloseTo( layout.contentWidth, 0 );
		for ( const element of layout.elements ) {
			expect( Math.abs( element.center - viewport.width / 2 ) ).toBeLessThanOrEqual( 2 );
			expect( element.width ).toBeLessThanOrEqual( 1120 );
		}
		expect( layout.scrollWidth ).toBeLessThanOrEqual( viewport.width );
	}
} );

test( 'landing shell centers classic template article content and preserves natural page growth', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 390, height: 640 } );
	await page.setContent( `
		<!doctype html>
		<html><body>
			<main class="mp-otp-authentication-page__main">
				<div class="mp-otp-authentication-page__content">
					<article class="mp-otp-authentication-page__article">
						<div class="third-party-embed" style="min-height: 1200px">Tall authentication content</div>
					</article>
				</div>
			</main>
		</body></html>
	` );
	await page.addStyleTag( { path: landingPageStylesheet } );

	const dimensions = await page.evaluate( () => {
		const main = document.querySelector( '.mp-otp-authentication-page__main' );
		const content = document.querySelector( '.mp-otp-authentication-page__content' );
		const article = document.querySelector( '.mp-otp-authentication-page__article' );
		const embed = document.querySelector( '.third-party-embed' );
		if ( ! main || ! content || ! article || ! embed ) {
			throw new Error( 'Classic-template fixture is incomplete.' );
		}
		const mainRect = main.getBoundingClientRect();
		const embedRect = embed.getBoundingClientRect();
		return {
			mainHeight: mainRect.height,
			documentHeight: document.documentElement.scrollHeight,
			embedTop: embedRect.top,
			embedBottom: embedRect.bottom,
			embedCenter: embedRect.left + embedRect.width / 2,
			mainPosition: getComputedStyle( main ).position,
			articlePosition: getComputedStyle( article ).position,
		};
	} );

	expect( dimensions.mainHeight ).toBeGreaterThan( 640 );
	expect( dimensions.documentHeight ).toBeGreaterThan( 640 );
	expect( dimensions.embedTop ).toBeGreaterThanOrEqual( 0 );
	expect( dimensions.embedBottom ).toBeGreaterThan( 640 );
	expect( dimensions.embedCenter ).toBeCloseTo( 195, 0 );
	expect( dimensions.mainPosition ).not.toBe( 'absolute' );
	expect( dimensions.articlePosition ).not.toBe( 'absolute' );
} );

test( 'landing shell keeps keyboard focus visible with reduced motion enabled', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 320, height: 480 } );
	await page.emulateMedia( { reducedMotion: 'reduce' } );
	await page.setContent( `
		<!doctype html>
		<html><body class="mp-otp-authentication-page">
			<main class="mp-otp-authentication-page__main">
				<div class="mp-otp-authentication-page__content">
					<div class="mp-otp-auth mp-otp-auth--unified">
						<form class="mp-otp-auth__form"><button class="mp-otp-auth__submit" type="button">Continue</button></form>
					</div>
				</div>
			</main>
		</body></html>
	` );
	await page.addStyleTag( { path: authenticationStylesheet } );
	await page.addStyleTag( { path: landingPageStylesheet } );
	const button = page.getByRole( 'button', { name: 'Continue' } );
	await page.keyboard.press( 'Tab' );
	await expect( button ).toBeFocused();
	const focusStyle = await button.evaluate( ( element ) => ( {
		outlineStyle: getComputedStyle( element ).outlineStyle,
		outlineWidth: getComputedStyle( element ).outlineWidth,
	} ) );
	expect( focusStyle.outlineStyle ).not.toBe( 'none' );
	expect( Number.parseFloat( focusStyle.outlineWidth ) ).toBeGreaterThan( 0 );
} );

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

test( 'landing shell centers generic page content across embed types and viewport sizes', async ( {
	page,
} ) => {
	await page.setContent( `
		<!doctype html>
		<html>
		<head>
			<style>
				/* Simulate theme layout rules that the plugin-owned shell must contain. */
				main { display: block !important; min-height: 0 !important; padding: 0 !important; }
			</style>
		</head>
		<body>
			<div class="wp-site-blocks" style="max-width: 800px; margin-inline: auto">
			<main class="mp-otp-authentication-page__main">
				<div class="mp-otp-authentication-page__content">
					<article class="mp-otp-authentication-page__article">
						<div id="gutenberg-block" class="wp-block-group" dir="rtl">Gutenberg authentication block</div>
						<div id="elementor-widget" class="elementor-widget-container" dir="ltr">Elementor authentication widget</div>
						<div id="shortcode-output">Shortcode authentication output</div>
					</article>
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
			const article = document.querySelector( '.mp-otp-authentication-page__article' );
			if ( ! main || ! content || ! article ) {
				throw new Error( 'Landing-page content fixture is incomplete.' );
			}
			const mainRect = main.getBoundingClientRect();
			const contentRect = content.getBoundingClientRect();
			const articleRect = article.getBoundingClientRect();
			return {
				mainLeft: mainRect.left,
				mainWidth: mainRect.width,
				mainTop: mainRect.top,
				mainBottom: mainRect.bottom,
				mainHeight: mainRect.height,
				contentTop: contentRect.top,
				contentBottom: contentRect.bottom,
				contentLeft: contentRect.left,
				contentRight: contentRect.right,
				articleWidth: articleRect.width,
				articleTop: articleRect.top,
				articleBottom: articleRect.bottom,
				scrollWidth: document.documentElement.scrollWidth,
			};
		} );

		const verticalSpaceAbove = layout.contentTop - layout.mainTop;
		const verticalSpaceBelow = layout.mainBottom - layout.contentBottom;
		expect( layout.mainLeft ).toBeCloseTo( 0, 0 );
		expect( layout.mainWidth ).toBeCloseTo( viewport.width, 0 );
		expect( layout.mainHeight ).toBeGreaterThanOrEqual( viewport.height );
		expect( Math.abs( verticalSpaceAbove - verticalSpaceBelow ) ).toBeLessThanOrEqual( 2 );
		expect( layout.contentLeft ).toBeGreaterThanOrEqual( 0 );
		expect( layout.contentRight ).toBeLessThanOrEqual( viewport.width );
		expect( layout.articleWidth ).toBeLessThanOrEqual( 1120 );
		expect( layout.scrollWidth ).toBeLessThanOrEqual( viewport.width );
	}
} );

test( 'landing shell allows tall generic content to grow and scroll without absolute positioning', async ( {
	page,
} ) => {
	await page.setViewportSize( { width: 390, height: 640 } );
	await page.setContent( `
		<!doctype html>
		<html><body>
			<main class="mp-otp-authentication-page__main">
				<div class="mp-otp-authentication-page__content">
					<div class="third-party-embed" style="min-height: 1200px">Tall authentication content</div>
				</div>
			</main>
		</body></html>
	` );
	await page.addStyleTag( { path: landingPageStylesheet } );

	const dimensions = await page.evaluate( () => {
		const main = document.querySelector( '.mp-otp-authentication-page__main' );
		const content = document.querySelector( '.mp-otp-authentication-page__content' );
		if ( ! main || ! content ) {
			throw new Error( 'Tall-content fixture is incomplete.' );
		}
		return {
			mainHeight: main.getBoundingClientRect().height,
			contentHeight: content.getBoundingClientRect().height,
			documentHeight: document.documentElement.scrollHeight,
			mainPosition: getComputedStyle( main ).position,
			contentPosition: getComputedStyle( content ).position,
		};
	} );

	expect( dimensions.contentHeight ).toBeGreaterThan( 640 );
	expect( dimensions.mainHeight ).toBeGreaterThan( 640 );
	expect( dimensions.documentHeight ).toBeGreaterThan( 640 );
	expect( dimensions.mainPosition ).not.toBe( 'absolute' );
	expect( dimensions.contentPosition ).not.toBe( 'absolute' );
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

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

test( 'landing shell anchors configured forms to the main wrapper bottom across viewport sizes', async ( {
	page,
} ) => {
	await page.setContent( `
		<!doctype html>
		<html>
		<head>
			<style>
				/* Simulate common theme rules that the plugin-owned shell must contain. */
				body .mp-otp-auth { width: 100% !important; }
				main { display: block !important; min-height: 0 !important; padding: 0 !important; }
			</style>
		</head>
		<body class="mp-otp-authentication-page">
			<main class="mp-otp-authentication-page__main">
				<div class="mp-otp-authentication-page__content">
					<div id="unified-form" class="mp-otp-auth mp-otp-auth--unified mp-otp-auth--align-right" dir="rtl" style="--mp-otp-width: 620px">
						<form class="mp-otp-auth__form"><button class="mp-otp-auth__submit" type="button">Continue</button></form>
					</div>
					<div id="separate-form" class="mp-otp-auth mp-otp-auth--separate mp-otp-auth--align-left" dir="ltr">
						<form class="mp-otp-auth__form"><button class="mp-otp-auth__submit" type="button">Register</button></form>
					</div>
				</div>
			</main>
		</body>
		</html>
	` );
	await page.addStyleTag( { path: authenticationStylesheet } );
	await page.addStyleTag( { path: landingPageStylesheet } );

	for ( const viewport of [
		{ width: 1440, height: 900 },
		{ width: 768, height: 1024 },
		{ width: 375, height: 812 },
		{ width: 320, height: 640 },
	] ) {
		await page.setViewportSize( viewport );
		const layout = await page.evaluate( () => {
			const content = document.querySelector( '.mp-otp-authentication-page__content' );
			const main = document.querySelector( '.mp-otp-authentication-page__main' );
			const unified = document.querySelector( '#unified-form' );
			const separate = document.querySelector( '#separate-form' );
			if ( ! content || ! main || ! unified || ! separate ) {
				throw new Error( 'Landing-page layout fixture is incomplete.' );
			}
			const contentRect = content.getBoundingClientRect();
			const unifiedRect = unified.getBoundingClientRect();
			const separateRect = separate.getBoundingClientRect();
			return {
				contentLeft: contentRect.left,
				contentRight: contentRect.right,
				unifiedLeft: unifiedRect.left,
				unifiedRight: unifiedRect.right,
				unifiedCenterX: unifiedRect.left + unifiedRect.width / 2,
				unifiedWidth: unifiedRect.width,
				unifiedDirection: getComputedStyle( unified ).direction,
				separateDirection: getComputedStyle( separate ).direction,
				separateLeft: separateRect.left,
				separateRight: separateRect.right,
				separateCenterX: separateRect.left + separateRect.width / 2,
				separateWidth: separateRect.width,
				mainTop: main.getBoundingClientRect().top,
				mainBottom: main.getBoundingClientRect().bottom,
				unifiedTop: unifiedRect.top,
				unifiedBottom: unifiedRect.bottom,
				separateTop: separateRect.top,
				separateBottom: separateRect.bottom,
				mainHeight: main.getBoundingClientRect().height,
				mainPaddingTop: Number.parseFloat( getComputedStyle( main ).paddingTop ),
				scrollWidth: document.documentElement.scrollWidth,
			};
		} );

		expect( layout.unifiedWidth ).toBeCloseTo(
			Math.min( 620, layout.contentRight - layout.contentLeft ),
			0
		);
		expect( layout.separateWidth ).toBeCloseTo(
			Math.min( 1024, layout.contentRight - layout.contentLeft ),
			0
		);
		const contentCenterX = ( layout.contentLeft + layout.contentRight ) / 2;
		expect( layout.unifiedCenterX ).toBeCloseTo( contentCenterX, 0 );
		expect( layout.separateCenterX ).toBeCloseTo( contentCenterX, 0 );
		expect( layout.unifiedBottom ).toBeCloseTo( layout.mainBottom, 0 );
		expect( layout.separateBottom ).toBeCloseTo( layout.mainBottom, 0 );
		expect( layout.unifiedTop ).toBeGreaterThan( layout.mainTop );
		expect( layout.separateTop ).toBeGreaterThan( layout.mainTop );
		expect( layout.unifiedDirection ).toBe( 'rtl' );
		expect( layout.separateDirection ).toBe( 'ltr' );
		expect( layout.mainHeight ).toBeGreaterThanOrEqual( viewport.height );
		expect( layout.mainPaddingTop ).toBeGreaterThanOrEqual( viewport.width <= 600 ? 32 : 40 );
		expect( layout.scrollWidth ).toBeLessThanOrEqual( viewport.width );
	}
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

import { expect, test } from '@playwright/test';
import path from 'node:path';

const authenticationScript = path.resolve(
	process.cwd(),
	'assets/js/authentication-form.js'
);
const authenticationStyles = path.resolve(
	process.cwd(),
	'assets/css/authentication-form.css'
);

function renderForm(
	purpose: 'login' | 'registration',
	mode: 'otp' | 'password' | 'both',
	customFields: boolean,
	deliveryChannels: Array< 'sms' | 'voice' > = [],
	defaultChannel: 'sms' | 'voice' = 'sms'
): string {
	const registrationFields =
		purpose === 'registration' && customFields
			? '<div class="mp-otp-auth__field mp-otp-auth__field--floating-label" data-custom-field="display_name"><label for="otp-display-name">Display name</label><input id="otp-display-name" name="display_name" placeholder=" " required></div>'
			: '';
	const password =
		mode === 'password' || mode === 'both'
			? '<div class="mp-otp-auth__field mp-otp-auth__field--floating-label" data-password-step ' +
			  ( purpose === 'login' && mode === 'both' ? 'hidden' : '' ) +
			  '><label for="otp-password-' +
			  purpose +
			  '">گذرواژه</label><input id="otp-password-' +
			  purpose +
			  '" name="password" type="password" placeholder=" " ' +
			  ( mode === 'password' ? 'required' : '' ) +
			  '></div>'
			: '';

	const visibleDeliveryChannels = mode === 'password' ? [] : deliveryChannels;
	const deliverySelector =
		visibleDeliveryChannels.length > 1
			? '<fieldset class="mp-otp-auth__delivery" data-delivery-selector><legend>روش دریافت کد</legend><div class="mp-otp-auth__delivery-options">' + visibleDeliveryChannels.map( ( channel ) => '<label class="mp-otp-auth__delivery-option"><input type="radio" name="delivery_channel" value="' + channel + '" ' + ( channel === defaultChannel ? 'checked' : '' ) + '><span>' + ( channel === 'sms' ? 'دریافت کد با پیامک' : 'دریافت کد با تماس صوتی' ) + '</span></label>' ).join( '' ) + '</div></fieldset>'
			: visibleDeliveryChannels.length === 1
				? '<input type="hidden" name="delivery_channel" value="' + visibleDeliveryChannels[ 0 ] + '">'
				: '';

	return (
		'<section data-auth-panel="' +
		purpose +
		'" ' +
		( purpose === 'registration' ? 'hidden' : '' ) +
		'><form method="post" class="mp-otp-auth__form" data-otp-auth-form data-purpose="' +
		purpose +
		'" data-mode="' +
		mode +
		'">' +
		deliverySelector +
		'<div class="mp-otp-auth__field mp-otp-auth__field--floating-label" data-phone-step><label for="otp-phone-' +
		purpose +
		'">شماره تلفن همراه</label><input id="otp-phone-' +
		purpose +
		'" name="phone" type="tel" placeholder=" " required></div>' +
		'<input type="hidden" name="challenge_id" value="">' +
		password +
		registrationFields +
		'<div class="mp-otp-auth__field mp-otp-auth__otp-field" data-otp-step data-code-length="6" hidden><label id="otp-code-label-' +
		purpose +
		'">کد تأیید</label><div role="group" aria-labelledby="otp-code-label-' +
		purpose +
		'" dir="ltr" data-otp-inputs>' +
		Array.from({ length: 6 }, ( _, index ) => '<input data-otp-digit aria-label="رقم ' + ( index + 1 ) + ' از 6 کد تأیید" maxlength="1">').join('') +
		'</div><input type="hidden" name="code" data-otp-code><p data-auth-expiry></p><p><bdi data-auth-phone-display></bdi></p><button type="button" data-auth-change-phone>تغییر شماره</button></div>' +
		'<p class="mp-otp-auth__message" data-auth-message role="status" aria-live="polite" tabindex="-1"></p>' +
		'<button type="submit" class="mp-otp-auth__submit">' +
		( purpose === 'registration' ? 'ایجاد حساب کاربری' : 'ارسال کد' ) +
		'</button>' +
		( purpose === 'login' ? '<button type="button" data-auth-forgot-trigger>گذرواژه را فراموش کرده‌اید؟</button>' : '' ) +
		'<button type="button" data-auth-resend hidden disabled>ارسال مجدد رمز</button>' +
		'</form></section>'
	);
}

function renderRecoveryForm(): string {
	return (
		'<section class="mp-otp-auth__recovery" data-password-recovery hidden>' +
		'<h2>بازیابی گذرواژه</h2>' +
		'<form class="mp-otp-auth__form" data-password-recovery-form>' +
		'<div data-recovery-phone-step><label for="recovery-phone">شماره موبایل</label><input id="recovery-phone" name="phone" type="tel" required></div>' +
		'<div data-recovery-code-step hidden><label for="recovery-code">کد بازیابی</label><input id="recovery-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9۰-۹٠-٩]{6}" maxlength="6" data-recovery-code><p class="mp-otp-auth__expiry" data-recovery-expiry></p><p><bdi data-recovery-phone-display></bdi></p><button type="button" data-recovery-change-phone>تغییر شماره</button></div>' +
		'<div data-recovery-password-step hidden><label for="recovery-password">گذرواژه جدید</label><input id="recovery-password" name="password" type="password" minlength="12" required><label for="recovery-confirmation">تکرار گذرواژه جدید</label><input id="recovery-confirmation" name="password_confirmation" type="password" minlength="12" required data-recovery-confirmation></div>' +
		'<input type="hidden" name="challenge_id" value="">' +
		'<p data-recovery-message role="status" aria-live="polite"></p>' +
		'<button type="submit" data-recovery-submit>ارسال کد بازیابی</button>' +
		'<button type="button" data-recovery-resend hidden disabled>ارسال مجدد کد بازیابی</button>' +
		'<button type="button" data-auth-recovery-back>بازگشت به ورود</button>' +
		'</form></section>'
	);
}

function createMarkup(
	options: {
		customFields?: boolean;
		mode?: 'otp' | 'password' | 'both';
		dir?: 'ltr' | 'rtl';
		template?: 'basic' | 'digikala' | 'snapp' | 'tapsi' | 'occasion';
		deliveryChannels?: Array< 'sms' | 'voice' >;
		defaultChannel?: 'sms' | 'voice';
	} = {}
): string {
	const customFields = Boolean( options.customFields );
	const mode = options.mode || 'otp';
	const dir = options.dir || 'ltr';
	const template = options.template || 'basic';
	const tabs = customFields
		? '<div role="tablist"><button type="button" role="tab" data-auth-tab data-auth-purpose="login" aria-selected="true">ورود</button><button type="button" role="tab" data-auth-tab data-auth-purpose="registration" aria-selected="false">ایجاد حساب کاربری</button></div>'
		: mode === 'password'
			? '<button type="button" data-auth-register-trigger>تازه به جمع ما پیوسته‌اید؟ حساب کاربری بسازید</button>'
			: '';
	return (
		'<div id="otp-auth" class="mp-otp-auth mp-otp-auth--template-' + template + '" dir="' + dir + '" data-rest-base="http://127.0.0.1/wp-json/melipayamak-otp/v1">' +
		'<div data-auth-main>' +
		tabs +
		renderForm( 'login', mode, customFields, options.deliveryChannels || [], options.defaultChannel || 'sms' ) +
		( customFields
			? renderForm( 'registration', mode, customFields, options.deliveryChannels || [], options.defaultChannel || 'sms' )
			: '' ) +
		'</div>' +
		renderRecoveryForm() +
		'</div>'
	);
}

async function loadAuthenticationPage(
	page: import('@playwright/test').Page,
	markup: string
): Promise< void > {
	await page.route( 'http://127.0.0.1/', ( route ) =>
		route.fulfill( {
			status: 200,
			contentType: 'text/html; charset=utf-8',
			body: markup,
		} )
	);
	await page.addInitScript( () => {
		const browserWindow = window as Window & {
			wp?: { i18n?: { __( message: string ): string } };
		};
		browserWindow.wp = {
			i18n: { __( message: string ) { return message; } },
		};
	} );
	await page.goto( 'http://127.0.0.1/' );
	await page.addStyleTag( { path: authenticationStyles } );
	await page.addScriptTag( { path: authenticationScript } );
}


test( 'completes OTP password recovery without a visitor-selected delivery channel in every verification mode', async ( { page } ) => {
	let otpPayload: Record< string, unknown > | undefined;
	let resetPayload: Record< string, unknown > | undefined;
	let passwordLoginRequests = 0;
	let otpVerifyRequests = 0;

	await page.route( '**/auth/otp/request', async ( route ) => {
		otpPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'a'.repeat( 64 ),
				expires_in: 300,
				resend_after: 30,
			} ),
		} );
	} );
	await page.route( '**/auth/password/reset', async ( route ) => {
		resetPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( { reset: true } ),
		} );
	} );
	await page.route( '**/auth/password/login', async ( route ) => {
		passwordLoginRequests += 1;
		await route.fulfill( { status: 401, contentType: 'application/json', body: '{}' } );
	} );
	await page.route( '**/auth/otp/verify', async ( route ) => {
		otpVerifyRequests += 1;
		await route.fulfill( { status: 401, contentType: 'application/json', body: '{}' } );
	} );

	for ( const mode of [ 'otp', 'password', 'both' ] as const ) {
		otpPayload = undefined;
		resetPayload = undefined;
		await loadAuthenticationPage(
			page,
			createMarkup( { mode, customFields: true, dir: mode === 'both' ? 'rtl' : 'ltr' } )
		);

		await page.getByRole( 'button', { name: 'گذرواژه را فراموش کرده‌اید؟' } ).click();
		const recovery = page.locator( '[data-password-recovery]' );
		await expect( recovery ).toBeVisible();
		await recovery.getByLabel( 'شماره موبایل' ).fill( '09123456789' );
		await recovery.getByRole( 'button', { name: 'ارسال کد بازیابی' } ).click();

		await expect.poll( () => otpPayload ).toBeDefined();
		expect( otpPayload ).toEqual( {
			phone: '09123456789',
			purpose: 'password_reset',
		} );
		await expect( recovery.locator( '[data-recovery-message]' ) ).toContainText(
			'اگر این شماره به حساب کاربری تأییدشده‌ای متصل باشد'
		);
		await expect( recovery.locator( '[data-recovery-expiry]' ) ).toContainText( '300' );
		await expect( recovery.getByRole( 'button', { name: /ارسال مجدد تا.*30/ } ) ).toBeDisabled();

		await recovery.getByLabel( 'کد بازیابی' ).fill( '123456' );
		await recovery.getByLabel( 'گذرواژه جدید', { exact: true } ).fill( 'new-recovery-password-123' );
		await recovery.getByLabel( 'تکرار گذرواژه جدید' ).fill( 'different-recovery-password' );
		await recovery.getByRole( 'button', { name: 'تغییر گذرواژه' } ).click();
		await expect( recovery.locator( '[data-recovery-message]' ) ).toContainText(
			'گذرواژه و تکرار آن یکسان نیستند'
		);
		expect( resetPayload ).toBeUndefined();

		await recovery.getByLabel( 'تکرار گذرواژه جدید' ).fill( 'new-recovery-password-123' );
		await recovery.getByRole( 'button', { name: 'تغییر گذرواژه' } ).click();
		await expect.poll( () => resetPayload ).toBeDefined();
		expect( resetPayload ).toEqual( {
			phone: '09123456789',
			challenge_id: 'a'.repeat( 64 ),
			code: '123456',
			password: 'new-recovery-password-123',
			password_confirmation: 'new-recovery-password-123',
		} );
		await expect( recovery.locator( '[data-recovery-message]' ) ).toContainText(
			'گذرواژه با موفقیت تغییر کرد'
		);
		expect( passwordLoginRequests ).toBe( 0 );
		expect( otpVerifyRequests ).toBe( 0 );
		await recovery.getByRole( 'button', { name: 'بازگشت به ورود' } ).click();
		await expect( recovery ).toBeHidden();
		await expect( page.locator( '[data-auth-main]' ) ).toBeVisible();
	}
} );

test( 'recovery resend clears the previous code and refreshes server-provided timing', async ( { page } ) => {
	const requests: Array< Record< string, unknown > > = [];
	let requestCount = 0;
	await page.route( '**/auth/otp/request', async ( route ) => {
		requests.push( route.request().postDataJSON() );
		requestCount += 1;
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: requestCount === 1 ? 'a'.repeat( 64 ) : 'b'.repeat( 64 ),
				expires_in: requestCount === 1 ? 300 : 240,
				resend_after: requestCount === 1 ? 0 : 45,
			} ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup() );
	await page.getByRole( 'button', { name: 'گذرواژه را فراموش کرده‌اید؟' } ).click();
	const recovery = page.locator( '[data-password-recovery]' );
	await recovery.getByLabel( 'شماره موبایل' ).fill( '09123456789' );
	await recovery.getByRole( 'button', { name: 'ارسال کد بازیابی' } ).click();
	await expect.poll( () => requestCount ).toBe( 1 );
	await recovery.getByLabel( 'کد بازیابی' ).fill( '123456' );

	await recovery.getByRole( 'button', { name: 'ارسال مجدد رمز' } ).click();
	await expect.poll( () => requestCount ).toBe( 2 );
	expect( requests[ 1 ] ).toEqual( {
		phone: '09123456789',
		purpose: 'password_reset',
		resend_challenge_id: 'a'.repeat( 64 ),
	} );
	await expect( recovery.getByLabel( 'کد بازیابی' ) ).toHaveValue( '' );
	await expect( recovery.locator( '[data-recovery-expiry]' ) ).toContainText( '240' );
	await expect( recovery.getByRole( 'button', { name: /ارسال مجدد تا.*45/ } ) ).toBeDisabled();
} );

test( 'centers phone numbers with letter spacing and stable LTR digit direction in every template', async ( { page } ) => {
	for ( const template of [ 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ] as const ) {
		await loadAuthenticationPage( page, createMarkup( { template, dir: 'rtl' } ) );
		const phone = page.getByLabel( 'شماره تلفن همراه' );
		await expect( phone ).toHaveCSS( 'text-align', 'center' );
		const letterSpacing = await phone.evaluate( ( input ) =>
			Number.parseFloat( getComputedStyle( input ).letterSpacing )
		);
		expect( letterSpacing ).toBeGreaterThan( 0 );
		await expect( phone ).toHaveCSS( 'direction', 'ltr' );
	}
} );

test( 'floats labels on focus or value for text fields but not OTP digits', async ( { page } ) => {
	for ( const template of [ 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ] as const ) {
		await loadAuthenticationPage(
			page,
			createMarkup( { customFields: true, template } )
		);
		await page.getByRole( 'tab', { name: 'ایجاد حساب کاربری' } ).click();

		const phoneField = page.locator( '[data-auth-panel="registration"] [data-phone-step]' );
		const phoneLabel = phoneField.locator( ':scope > label' );
		const phoneInput = phoneField.locator( 'input[name="phone"]' );
		const phoneLabelBeforeFocus = await phoneLabel.boundingBox();
		const phoneInputBox = await phoneInput.boundingBox();
		if ( ! phoneLabelBeforeFocus || ! phoneInputBox ) {
			throw new Error( 'Phone field geometry could not be measured.' );
		}
		expect( phoneLabelBeforeFocus.y ).toBeGreaterThan( phoneInputBox.y );

		await phoneInput.focus();
		await expect( phoneLabel ).toHaveCSS( 'top', '-6.4px' );
		const focusedPhoneLabel = await phoneLabel.boundingBox();
		if ( ! focusedPhoneLabel ) {
			throw new Error( 'Focused phone label geometry could not be measured.' );
		}
		expect( focusedPhoneLabel.y ).toBeLessThan( phoneInputBox.y );

		const customInput = page.getByLabel( 'Display name' );
		await customInput.fill( 'Example User' );
		await customInput.blur();
		const customLabel = page.locator( '[data-custom-field="display_name"] > label' );
		await expect( customLabel ).toHaveCSS( 'top', '-6.4px' );
		const customLabelBox = await customLabel.boundingBox();
		const customInputBox = await customInput.boundingBox();
		if ( ! customLabelBox || ! customInputBox ) {
			throw new Error( 'Custom field geometry could not be measured.' );
		}
		expect( customLabelBox.y ).toBeLessThan( customInputBox.y );

		const otpLabel = page.locator(
			'[data-auth-panel="registration"] [data-otp-step] > label'
		);
		await expect( otpLabel ).not.toHaveCSS( 'position', 'absolute' );
	}
} );

test( 'automatically requests an OTP at eleven Persian or Latin phone digits', async ( { page } ) => {
	let requestCount = 0;
	let requestPayload: Record< string, unknown > | undefined;
	await page.route( '**/auth/otp/request', async ( route ) => {
		requestCount += 1;
		requestPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'auto-phone-challenge',
				expires_in: 300,
				resend_after: 30,
			} ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup() );
	const phone = page.getByLabel( 'شماره تلفن همراه' );
	await phone.fill( '۰۹۱۲۳۴۵۶۷۸۹' );
	await expect( page.locator( '[data-auth-panel="login"] [data-otp-step]' )
 ).toBeVisible();
	await expect.poll( () => requestCount ).toBe( 1 );
	expect( requestPayload ).toEqual( {
		phone: '۰۹۱۲۳۴۵۶۷۸۹',
		purpose: 'login',
	} );
} );

test( 'submits the selected delivery channel and binds resend to the issued challenge', async ( { page } ) => {
	const requests: Array< Record< string, unknown > > = [];
	let challenge = 0;
	await page.route( '**/auth/otp/request', async ( route ) => {
		requests.push( route.request().postDataJSON() );
		challenge += 1;
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'channel-challenge-' + challenge,
				channel: 'voice',
				expires_in: 300,
				resend_after: 0,
			} ),
		} );
	} );

	await loadAuthenticationPage(
		page,
		createMarkup( { deliveryChannels: [ 'sms', 'voice' ], defaultChannel: 'sms' } )
	);
	await page.getByLabel( 'دریافت کد با تماس صوتی' ).check();
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	await expect.poll( () => requests.length ).toBe( 1 );
	expect( requests[ 0 ] ).toEqual( {
		phone: '09123456789',
		purpose: 'login',
		channel: 'voice',
	} );
	await expect( page.locator( '[data-delivery-selector] input' ).first() ).toBeDisabled();
	await page.locator( '[data-auth-resend]' ).click();
	await expect.poll( () => requests.length ).toBe( 2 );
	expect( requests[ 1 ] ).toEqual( {
		phone: '09123456789',
		purpose: 'login',
		channel: 'voice',
		resend_challenge_id: 'channel-challenge-1',
	} );
} );


test( 'allows changing delivery channel and retrying after an initial delivery error', async ( { page } ) => {
	const requests: Array< Record< string, unknown > > = [];
	let attempt = 0;
	await page.route( '**/auth/otp/request', async ( route ) => {
		requests.push( route.request().postDataJSON() );
		attempt += 1;
		await route.fulfill( {
			status: attempt === 1 ? 503 : 200,
			contentType: 'application/json',
			body: JSON.stringify(
				attempt === 1
					? { code: 'otp_delivery_unavailable', message: 'Unavailable', data: { status: 503 } }
					: { accepted: true, challenge_id: 'recovered-channel-challenge', channel: 'voice', expires_in: 300, resend_after: 30 }
			),
		} );
	} );

	await loadAuthenticationPage(
		page,
		createMarkup( { deliveryChannels: [ 'sms', 'voice' ], defaultChannel: 'sms' } )
	);
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	await expect.poll( () => requests.length ).toBe( 1 );
	await expect( page.locator( '[data-delivery-selector]' ) ).toBeEnabled();
	await page.getByLabel( 'دریافت کد با تماس صوتی' ).check();
	await expect.poll( () => requests.length ).toBe( 2 );
	expect( requests[ 1 ] ).toEqual( {
		phone: '09123456789',
		purpose: 'login',
		channel: 'voice',
	} );
} );

test( 'uses the only enabled channel without rendering a redundant selector', async ( { page } ) => {
	await loadAuthenticationPage(
		page,
		createMarkup( { deliveryChannels: [ 'voice' ], defaultChannel: 'voice' } )
	);
	await expect( page.locator( '[data-delivery-selector]' ) ).toHaveCount( 0 );
	await expect( page.locator( '[name="delivery_channel"]' ) ).toHaveValue( 'voice' );
} );

test( 'announces the delivery choice as a labelled radio group and supports native keyboard selection', async ( { page } ) => {
	await loadAuthenticationPage(
		page,
		createMarkup( { deliveryChannels: [ 'sms', 'voice' ], defaultChannel: 'sms', dir: 'rtl' } )
	);

	const group = page.getByRole( 'group', { name: 'روش دریافت کد' } );
	const sms = page.getByRole( 'radio', { name: 'دریافت کد با پیامک' } );
	const voice = page.getByRole( 'radio', { name: 'دریافت کد با تماس صوتی' } );

	await expect( group ).toBeVisible();
	await expect( sms ).toBeChecked();
	await sms.focus();
	await expect( page.locator( '.mp-otp-auth__delivery-option' ).first() ).toHaveCSS( 'outline-style', 'solid' );
	await page.keyboard.press( 'ArrowDown' );
	await expect( voice ).toBeChecked();
} );

test( 'keeps delivery choices touch-friendly and within narrow RTL layouts', async ( { page } ) => {
	await page.setViewportSize( { width: 360, height: 800 } );
	await loadAuthenticationPage(
		page,
		createMarkup( { deliveryChannels: [ 'sms', 'voice' ], defaultChannel: 'sms', dir: 'rtl' } )
	);

	const metrics = await page.locator( '.mp-otp-auth__delivery-options' ).evaluate( ( element ) => {
		const options = Array.from( element.querySelectorAll( '.mp-otp-auth__delivery-option' ) );
		return {
			clientWidth: element.clientWidth,
			scrollWidth: element.scrollWidth,
			columns: getComputedStyle( element ).gridTemplateColumns.split( ' ' ).length,
			minimumHeight: Math.min( ...options.map( ( option ) => option.getBoundingClientRect().height ) ),
		};
	} );

	expect( metrics.scrollWidth ).toBeLessThanOrEqual( metrics.clientWidth );
	expect( metrics.columns ).toBe( 1 );
	expect( metrics.minimumHeight ).toBeGreaterThanOrEqual( 48 );
} );

test( 'removes delivery selector animation when reduced motion is requested', async ( { page } ) => {
	await page.emulateMedia( { reducedMotion: 'reduce' } );
	await loadAuthenticationPage(
		page,
		createMarkup( { deliveryChannels: [ 'sms', 'voice' ] } )
	);

	const duration = await page.locator( '.mp-otp-auth__delivery-option' ).first().evaluate(
		( element ) => getComputedStyle( element ).transitionDuration
	);
	expect( Number.parseFloat( duration ) * 1000 ).toBeLessThanOrEqual( 0.01 );
} );

test( 'automatically verifies when the configured OTP is complete', async ( { page } ) => {
	let verificationPayload: Record< string, unknown > | undefined;
	await page.route( '**/auth/otp/request', ( route ) =>
		route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'auto-verify-challenge',
				expires_in: 300,
				resend_after: 30,
			} ),
		} )
	);
	await page.route( '**/auth/otp/verify', async ( route ) => {
		verificationPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( { verified: true } ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup() );
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	await expect(
		page.locator( '[data-auth-panel="login"] [data-otp-step]' )

	).toBeVisible();
	for ( const [ index, digit ] of [ '1', '2', '3', '4', '5', '6' ].entries() ) {
		await page.locator( '[data-otp-digit]' ).nth( index ).fill( digit );
	}
	await expect.poll( () => verificationPayload ).toBeDefined();
	expect( verificationPayload ).toMatchObject( {
		phone: '09123456789',
		challenge_id: 'auto-verify-challenge',
		code: '123456',
	} );
} );


test( 'automatically verifies a complete OTP pasted into the digit cells', async ( { page } ) => {
	let verificationPayload: Record< string, unknown > | undefined;
	await page.route( '**/auth/otp/request', ( route ) =>
		route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'pasted-auto-verify',
				expires_in: 300,
				resend_after: 30,
			} ),
		} )
	);
	await page.route( '**/auth/otp/verify', async ( route ) => {
		verificationPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( { verified: true } ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup() );
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	await expect( page.locator( '[data-otp-step]' ) ).toBeVisible();
	await page.locator( '[data-otp-digit]' ).first().evaluate( ( input ) => {
		const transfer = new DataTransfer();
		transfer.setData( 'text/plain', '۱۲۳۴۵۶' );
		input.dispatchEvent( new ClipboardEvent( 'paste', { bubbles: true, clipboardData: transfer } ) );
	} );
	await expect.poll( () => verificationPayload ).toBeDefined();
	expect( verificationPayload ).toMatchObject( {
		challenge_id: 'pasted-auto-verify',
		code: '123456',
	} );
} );

test( 'requests an OTP and reveals the verification step', async ( {
	page,
} ) => {
	let requestPayload: Record< string, unknown > | undefined;
	await page.route( '**/auth/otp/request', async ( route ) => {
		requestPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'browser-challenge',
				expires_in: 300,
				resend_after: 30,
			} ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup() );
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );

	await expect( page.locator( '[data-otp-step]' ) ).toBeVisible();
	await expect( page.getByRole( 'group', { name: 'کد تأیید' } ) ).toBeVisible();
	await expect( page.locator( '[data-otp-digit]' ) ).toHaveCount( 6 );
	await expect( page.locator( '[data-auth-expiry]' ) ).toContainText( '300' );
	await expect( page.locator( '[data-auth-message]' ) ).toContainText(
		'رمز یک‌بارمصرف ارسال‌شده'
	);
	expect( requestPayload ).toEqual( {
		phone: '09123456789',
		purpose: 'login',
	} );
} );

test( 'shares the phone and otp interaction flow across every template', async ( { page } ) => {
	let requestCount = 0;
	await page.route( '**/auth/otp/request', async ( route ) => {
		requestCount += 1;
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'template-challenge-' + requestCount,
				expires_in: 300,
				resend_after: 30,
			} ),
		} );
	} );

	for ( const template of [ 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ] as const ) {
		await loadAuthenticationPage( page, createMarkup( { template, dir: 'rtl' } ) );
		await expect( page.locator( '.mp-otp-auth' ) ).toHaveClass( new RegExp( 'mp-otp-auth--template-' + template ) );
		await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
		await expect( page.locator( '[data-otp-step]' ) ).toBeVisible();
		await expect( page.locator( '[data-otp-digit]' ) ).toHaveCount( 6 );
		await expect( page.locator( '[data-auth-change-phone]' ) ).toBeVisible();
		await expect( page.locator( '[data-auth-expiry]' ) ).toContainText( '300' );
	}
	expect( requestCount ).toBe( 5 );
} );

test( 'routes login and registration OTP requests through the same provider-independent endpoint in every template', async ( { page } ) => {
	const requests: Array< Record< string, unknown > > = [];
	const templates = [ 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ] as const;
	await page.route( '**/auth/otp/request', async ( route ) => {
		requests.push( route.request().postDataJSON() );
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'unified-sender-' + requests.length,
				expires_in: 300,
				resend_after: 0,
			} ),
		} );
	} );

	for ( const template of templates ) {
		requests.length = 0;
		await loadAuthenticationPage(
			page,
			createMarkup( { template, customFields: true } )
		);

		const loginPanel = page.locator( '[data-auth-panel="login"]' );
		await loginPanel.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
		const loginResend = loginPanel.getByRole( 'button', { name: 'ارسال مجدد رمز' } );
		await expect( loginResend ).toBeEnabled();
		await loginResend.click();
		await expect( loginResend ).toBeEnabled();

		await page.getByRole( 'tab', { name: 'ایجاد حساب کاربری' } ).click();
		const registrationPanel = page.locator( '[data-auth-panel="registration"]' );
		await registrationPanel.getByLabel( 'Display name' ).fill( 'Example User' );
		await registrationPanel.getByLabel( 'شماره تلفن همراه' ).fill( '09123456788' );
		const registrationResend = registrationPanel.getByRole( 'button', { name: 'ارسال مجدد رمز' } );
		await expect( registrationResend ).toBeEnabled();
		await registrationResend.click();

		await expect.poll( () => requests, { message: template } ).toEqual( [
			{ phone: '09123456789', purpose: 'login' },
			{ phone: '09123456789', purpose: 'login', resend_challenge_id: 'unified-sender-1' },
			{ phone: '09123456788', purpose: 'registration' },
			{ phone: '09123456788', purpose: 'registration', resend_challenge_id: 'unified-sender-3' },
		] );
		await expect( registrationResend ).toBeEnabled();
	}
} );

test( 'supports keyboard navigation and deletion between OTP digit cells', async ( { page } ) => {
	await page.route( '**/auth/otp/request', ( route ) =>
		route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'keyboard-challenge',
				expires_in: 300,
				resend_after: 30,
			} ),
		} )
	);

	await loadAuthenticationPage( page, createMarkup( { dir: 'rtl' } ) );
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );

	const digits = page.locator( '[data-otp-digit]' );
	await expect( digits.nth( 0 ) ).toBeFocused();
	await digits.nth( 0 ).fill( '1' );
	await expect( digits.nth( 1 ) ).toBeFocused();
	await page.keyboard.press( 'ArrowLeft' );
	await expect( digits.nth( 0 ) ).toBeFocused();
	await page.keyboard.press( 'Backspace' );
	await expect( digits.nth( 0 ) ).toHaveValue( '' );
	await expect( page.locator( '[data-otp-code]' ) ).toHaveValue( '' );
} );

test( 'supports full-code paste and changing the destination phone number', async ( { page } ) => {
	let requests: Array< Record< string, unknown > > = [];
	await page.route( '**/auth/otp/request', async ( route ) => {
		requests.push( route.request().postDataJSON() );
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'paste-challenge-' + requests.length,
				expires_in: 300,
				resend_after: 0,
			} ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup( { dir: 'rtl' } ) );
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );

	await page.locator( '[data-otp-digit]' ).first().evaluate( ( input ) => {
		const transfer = new DataTransfer();
		transfer.setData( 'text/plain', '۱۲۳۴۵' );
		input.dispatchEvent( new ClipboardEvent( 'paste', { bubbles: true, clipboardData: transfer } ) );
	} );
	await expect( page.locator( '[data-otp-code]' ) ).toHaveValue( '12345' );
	await expect( page.locator( '[data-auth-phone-display]' ) ).toHaveText( '09123456789' );
	await expect( page.locator( '[data-otp-inputs]' ) ).toHaveAttribute( 'dir', 'ltr' );

	await page.getByRole( 'button', { name: 'تغییر شماره' } ).click();
	await expect( page.locator( '[data-otp-step]' ) ).toBeHidden();
	await expect( page.getByLabel( 'شماره تلفن همراه' ) ).toBeEnabled();
	await expect(
		page.locator( 'form' ).filter( { has: page.getByLabel( 'شماره تلفن همراه' ) } ).locator( '[name="challenge_id"]' )
	).toHaveValue( '' );

	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09111111111' );
	await expect.poll( () => requests ).toHaveLength( 2 );
	expect( requests[ 1 ] ).toMatchObject( { phone: '09111111111', purpose: 'login' } );
} );

test( 'switches between separate login and registration forms when custom fields exist', async ( {
	page,
} ) => {
	await loadAuthenticationPage(
		page,
		createMarkup( { customFields: true } )
	);

	const loginPanel = page.locator( '[data-auth-panel="login"]' );
	const registrationPanel = page.locator(
		'[data-auth-panel="registration"]'
	);
	await expect( loginPanel ).toBeVisible();
	await expect( registrationPanel ).toBeHidden();

	await page.getByRole( 'tab', { name: 'ایجاد حساب کاربری' } ).click();
	await expect( loginPanel ).toBeHidden();
	await expect( registrationPanel ).toBeVisible();
	await expect( page.getByLabel( 'Display name' ) ).toBeVisible();

	await page.getByRole( 'tab', { name: 'ورود' } ).click();
	await expect( loginPanel ).toBeVisible();
	await expect( registrationPanel ).toBeHidden();
	await expect( loginPanel.locator( '[data-custom-field]' ) ).toHaveCount(
		0
	);
} );

test( 'sends registration fields and maps server errors to the matching field', async ( {
	page,
} ) => {
	let verificationPayload: Record< string, unknown > | undefined;
	await page.route( '**/auth/otp/request', ( route ) =>
		route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'registration-challenge',
				expires_in: 300,
				resend_after: 30,
			} ),
		} )
	);
	await page.route( '**/auth/otp/verify', async ( route ) => {
		verificationPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 400,
			contentType: 'application/json',
			body: JSON.stringify( {
				message: 'لطفاً این فیلد را بررسی کنید.',
				data: { field: 'custom_fields.display_name' },
			} ),
		} );
	} );

	await loadAuthenticationPage(
		page,
		createMarkup( { customFields: true, mode: 'both' } )
	);
	await page.getByRole( 'tab', { name: 'ایجاد حساب کاربری' } ).click();
	// Complete registration-only fields before the phone step auto-requests OTP.
	await page.getByLabel( 'Display name' ).fill( 'Example User' );
	await page
		.locator( '[data-auth-panel="registration"]' )
		.getByLabel( 'شماره تلفن همراه' )
		.fill( '09123456789' );
	await expect(
		page.locator( '[data-auth-panel="registration"] [data-otp-step]' )
	).toBeVisible();
	for ( const [ index, digit ] of [ '1', '2', '3', '4', '5', '6' ].entries() ) {
		await page.locator( '[data-auth-panel="registration"] [data-otp-digit]' ).nth( index ).fill( digit );
	}

	await expect( page.getByLabel( 'Display name' ) ).toHaveAttribute(
		'aria-invalid',
		'true'
	);
	await expect( page.locator( '[data-field-error]' ) ).toBeVisible();
	expect( verificationPayload ).toMatchObject( {
		phone: '09123456789',
		custom_fields: { display_name: 'Example User' },
	} );
	expect( verificationPayload ).not.toHaveProperty( 'purpose' );
} );


test( 'announces authentication errors assertively without exposing account state', async ( {
	page,
} ) => {
	await page.route( '**/auth/otp/request', ( route ) =>
		route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'expired-challenge',
				expires_in: 300,
				resend_after: 0,
			} ),
		} )
	);
	await page.route( '**/auth/otp/verify', ( route ) =>
		route.fulfill( {
			status: 410,
			contentType: 'application/json',
			body: JSON.stringify( {
				message: 'This انجام درخواست ممکن نشد. لطفاً دوباره تلاش کنید.. Request a new code.',
			} ),
		} )
	);

	await loadAuthenticationPage( page, createMarkup() );
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	for ( const [ index, digit ] of [ '1', '2', '3', '4', '5', '6' ].entries() ) {
		await page.locator( '[data-otp-digit]' ).nth( index ).fill( digit );
	}
	const message = page.locator( '[data-auth-message]' );
	await expect( message ).toHaveAttribute( 'role', 'alert' );
	await expect( message ).toHaveAttribute( 'aria-live', 'assertive' );
	await expect( message ).toContainText( 'اعتبار این کد به پایان رسیده است.' );
	await expect( message ).not.toContainText( 'account exists' );
} );

test( 'resend control becomes available after the countdown and requests a fresh challenge', async ( {
	page,
} ) => {
	let requestCount = 0;
	await page.route( '**/auth/otp/request', ( route ) => {
		requestCount += 1;
		return route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'challenge-' + requestCount,
				expires_in: 300,
				resend_after: 0,
			} ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup() );
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	const resend = page.getByRole( 'button', { name: 'ارسال مجدد رمز' } );
	await expect( resend ).toBeVisible();
	await expect( resend ).toBeEnabled();
	await resend.click();
	await expect.poll( () => requestCount ).toBe( 2 );
	await expect( page.locator( '[data-otp-step]' ) ).toBeVisible();
} );

test( 'keeps the form busy while an authentication request is pending', async ( {
	page,
} ) => {
	let releaseRequest: ( () => void ) | undefined;
	let markRequestStarted: ( () => void ) | undefined;
	const requestStarted = new Promise<void>( ( resolve ) => {
		markRequestStarted = resolve;
	} );
	await page.route( '**/auth/otp/request', async ( route ) => {
		markRequestStarted?.();
		await new Promise<void>( ( resolve ) => {
			releaseRequest = resolve;
		} );
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'busy-challenge',
				expires_in: 300,
				resend_after: 0,
			} ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup() );
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	await requestStarted;
	const form = page.locator( '[data-otp-auth-form]' );
	await expect( form ).toHaveAttribute( 'aria-busy', 'true' );
	await expect( page.getByRole( 'button', { name: 'ارسال کد' } ) ).toBeDisabled();
	releaseRequest?.();
	await expect( form ).toHaveAttribute( 'aria-busy', 'false' );
} );

test( 'supports arrow-key navigation between authentication tabs in LTR', async ( {
	page,
} ) => {
	await loadAuthenticationPage(
		page,
		createMarkup( { customFields: true, dir: 'ltr' } )
	);
	const loginTab = page.getByRole( 'tab', { name: 'ورود' } );
	const registrationTab = page.getByRole( 'tab', {
		name: 'ایجاد حساب کاربری',
	} );

	await loginTab.focus();
	await page.keyboard.press( 'ArrowRight' );
	await expect( registrationTab ).toBeFocused();
	await expect( registrationTab ).toHaveAttribute( 'aria-selected', 'true' );
	await expect( page.locator( '[data-auth-panel="registration"]' ) ).toBeVisible();
	await page.keyboard.press( 'Home' );
	await expect( loginTab ).toBeFocused();
	await expect( loginTab ).toHaveAttribute( 'aria-selected', 'true' );
} );

test( 'reverses horizontal tab arrow navigation in RTL', async ( {
	page,
} ) => {
	await loadAuthenticationPage(
		page,
		createMarkup( { customFields: true, dir: 'rtl' } )
	);
	const loginTab = page.getByRole( 'tab', { name: 'ورود' } );
	const registrationTab = page.getByRole( 'tab', {
		name: 'ایجاد حساب کاربری',
	} );

	await loginTab.focus();
	await page.keyboard.press( 'ArrowLeft' );
	await expect( registrationTab ).toBeFocused();
	await expect( registrationTab ).toHaveAttribute( 'aria-selected', 'true' );
} );

test( 'does not render account tabs when no custom registration fields are configured', async ( {
	page,
} ) => {
	await loadAuthenticationPage( page, createMarkup() );
	await expect( page.locator( '[data-auth-tab]' ) ).toHaveCount( 0 );
	await expect( page.locator( '[data-auth-panel]' ) ).toHaveCount( 1 );
	await expect( page.locator( '[data-otp-auth-form]' ) ).toHaveCount( 1 );
} );

test( 'password-only mode hides delivery controls and registration uses the server default channel', async ( { page } ) => {
	let passwordPayload: Record< string, unknown > | undefined;
	let otpPayload: Record< string, unknown > | undefined;

	await page.route( '**/auth/password/login', async ( route ) => {
		passwordPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 401,
			contentType: 'application/json',
			body: JSON.stringify( { code: 'authentication_failed', message: 'Authentication failed.' } ),
		} );
	} );
	await page.route( '**/auth/otp/request', async ( route ) => {
		otpPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify( {
				accepted: true,
				challenge_id: 'password-mode-registration',
				expires_in: 300,
				resend_after: 30,
			} ),
		} );
	} );

	await loadAuthenticationPage(
		page,
		createMarkup( {
			customFields: true,
			mode: 'password',
			deliveryChannels: [ 'sms', 'voice' ],
			defaultChannel: 'voice',
		} )
	);

	await expect( page.locator( '[data-delivery-selector]' ) ).toHaveCount( 0 );
	await expect( page.locator( '[name="delivery_channel"]' ) ).toHaveCount( 0 );

	const login = page.locator( '[data-auth-panel="login"]' );
	await login.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	await login.getByLabel( 'گذرواژه' ).fill( 'existing-account-password' );
	await login.locator( 'button[type="submit"]' ).click();
	await expect.poll( () => passwordPayload ).toBeDefined();
	expect( passwordPayload ).toEqual( {
		phone: '09123456789',
		password: 'existing-account-password',
	} );
	expect( otpPayload ).toBeUndefined();

	await page.getByRole( 'tab', { name: 'ایجاد حساب کاربری' } ).click();
	const registration = page.locator( '[data-auth-panel="registration"]' );
	await registration.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	await registration.getByLabel( 'گذرواژه' ).fill( 'new-account-password' );
	await registration.getByLabel( 'Display name' ).fill( 'Example User' );
	await registration.locator( 'button[type="submit"]' ).click();

	await expect.poll( () => otpPayload ).toBeDefined();
	expect( otpPayload ).toEqual( {
		phone: '09123456789',
		purpose: 'registration',
	} );
} );

test( 'keeps phone entry enabled and omits delivery controls when switching to registration in password mode', async ( { page } ) => {
	await loadAuthenticationPage(
		page,
		createMarkup( { mode: 'password', deliveryChannels: [ 'sms', 'voice' ] } )
	);
	await page.getByRole( 'button', { name: 'تازه به جمع ما پیوسته‌اید؟ حساب کاربری بسازید' } ).click();
	await expect( page.getByLabel( 'شماره تلفن همراه' ) ).toBeEnabled();
	await expect( page.locator( '[data-password-step]' ) ).toBeVisible();
	await expect( page.locator( '[data-otp-step]' ) ).toBeHidden();
	await expect( page.locator( '[data-delivery-selector]' ) ).toHaveCount( 0 );
	await expect( page.locator( '[name="delivery_channel"]' ) ).toHaveCount( 0 );
} );

test( 'combined OTP/password mode progressively reveals password without a method selector', async ( {
	page,
} ) => {
	let passwordPayload: Record< string, unknown > | undefined;
	await page.route( '**/auth/password/login', async ( route ) => {
		passwordPayload = route.request().postDataJSON();
		await route.fulfill( {
			status: 401,
			contentType: 'application/json',
			body: JSON.stringify( { message: 'Authentication failed.' } ),
		} );
	} );

	await loadAuthenticationPage( page, createMarkup( { mode: 'both' } ) );
	await expect( page.locator( '[data-auth-method]' ) ).toHaveCount( 0 );
	await expect( page.locator( '[data-password-step]' ) ).toBeHidden();

	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	await expect( page.locator( '[data-password-step]' ) ).toBeVisible();
	await page.getByLabel( 'گذرواژه', { exact: true } ).fill( 'a-long-password-value' );
	await page.getByRole( 'button', { name: 'ورود' } ).click();
	await expect.poll( () => passwordPayload ).toBeDefined();

	expect( passwordPayload ).toEqual( {
		phone: '09123456789',
		password: 'a-long-password-value',
	} );
} );


test( 'collapses an empty authentication message and grows only for visible feedback', async ( { page } ) => {
	await loadAuthenticationPage( page, createMarkup() );
	const message = page.locator( '[data-auth-message]' );
	await expect( message ).toHaveCSS( 'min-height', '0px' );
	await expect( message ).toHaveCSS( 'display', 'none' );
	await message.evaluate( ( element ) => {
		element.textContent = 'یک پیام برای کاربر';
	} );
	await expect( message ).toHaveCSS( 'display', 'block' );
	await expect( message ).toContainText( 'یک پیام برای کاربر' );
} );

test( 'shows the configured Persian message for an unavailable OTP delivery request', async ( { page } ) => {
	await page.addInitScript( () => {
		( window as Window & { melipayamakOtpAuth?: Record< string, string > } ).melipayamakOtpAuth = {
			otp_delivery_unavailable: 'در حال حاضر امکان ارسال کد تأیید وجود ندارد. لطفاً بعداً دوباره تلاش کنید.',
			request_error: 'انجام درخواست ممکن نشد. لطفاً دوباره تلاش کنید.',
		};
	} );
	await page.route( '**/auth/otp/request', ( route ) =>
		route.fulfill( {
			status: 503,
			contentType: 'application/json',
			body: JSON.stringify( {
				code: 'otp_delivery_unavailable',
				message: 'Verification delivery is temporarily unavailable.',
				data: { status: 503 },
			} ),
		} )
	);
	await loadAuthenticationPage( page, createMarkup() );
	await page.getByLabel( 'شماره تلفن همراه' ).fill( '09123456789' );
	const message = page.locator( '[data-auth-message]' );
	await expect( message ).toContainText( 'در حال حاضر امکان ارسال کد تأیید وجود ندارد' );
	await expect( message ).not.toContainText( 'انجام درخواست ممکن نشد' );
} );


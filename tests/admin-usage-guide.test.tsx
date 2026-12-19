import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { OtpSettings } from '../src/admin/settings';
import { UsageGuide } from '../src/admin/components/UsageGuide';

jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

jest.mock( '@wordpress/components', () => ( {
	Guide: ( {
		contentLabel,
		pages,
	}: {
		contentLabel: string;
		pages: Array< { content: ReactNode } >;
	} ) => (
		<div role="dialog" aria-label={ contentLabel }>
			{ pages.map( ( page, index ) => (
				<div key={ index }>{ page.content }</div>
			) ) }
		</div>
	),
} ) );

let previousActEnvironment: boolean | undefined;

beforeAll( () => {
	const environment = globalThis as typeof globalThis & {
		IS_REACT_ACT_ENVIRONMENT?: boolean;
	};
	previousActEnvironment = environment.IS_REACT_ACT_ENVIRONMENT;
	environment.IS_REACT_ACT_ENVIRONMENT = true;
} );

afterAll( () => {
	const environment = globalThis as typeof globalThis & {
		IS_REACT_ACT_ENVIRONMENT?: boolean;
	};
	if ( previousActEnvironment === undefined ) {
		delete environment.IS_REACT_ACT_ENVIRONMENT;
	} else {
		environment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
	}
} );

type GuideSettings = Pick<
	OtpSettings,
	'login_register' | 'advanced' | 'otp'
>;

type GuideSettingsOverrides = {
	login_register?: Partial< OtpSettings['login_register'] >;
	advanced?: Partial< OtpSettings['advanced'] >;
	otp?: Partial< OtpSettings['otp'] >;
};

const createSettings = (
	overrides: GuideSettingsOverrides = {}
): GuideSettings => ( {
	login_register: {
		template_id: 'basic',
		verification_mode: 'otp',
		registration_enabled: true,
		login_path_enabled: false,
		login_path: '',
		default_role: 'subscriber',
		max_failed_attempts: 5,
		lockout_minutes: 15,
		fallback_bale_enabled: false,
		fallback_voice_enabled: false,
		...overrides.login_register,
	},
	advanced: {
		custom_fields: [],
		webhook_enabled: false,
		webhook_url: '',
		redirect_page_id: 0,
		...overrides.advanced,
	},
	otp: {
		length: 6,
		expiry_seconds: 300,
		resend_delay_seconds: 60,
		sender_mode: 'unconfigured',
		sender_line: '',
		smart_backup_lines: [ '', '', '' ],
		...overrides.otp,
	},
} );

describe( 'first-use Basic authentication preview', () => {
	let container: HTMLDivElement;
	let root: ReturnType< typeof createRoot >;

	function renderGuide(
		settings = createSettings(),
		direction: 'rtl' | 'ltr' = 'ltr',
		onOpenStyles = jest.fn()
	) {
		act( () => {
			root.render(
				<UsageGuide
					isOpen
					direction={ direction }
					settings={ settings }
					onFinish={ jest.fn() }
					onOpenStyles={ onOpenStyles }
				/>
			);
		} );
		return container.querySelector( '.otp-usage-demo' )!;
	}

	beforeEach( () => {
		container = document.createElement( 'div' );
		document.body.appendChild( container );
		root = createRoot( container );
	} );

	afterEach( () => {
		act( () => root.unmount() );
		container.remove();
	} );

	it( 'previews the unified Basic flow without a real form', () => {
		const demo = renderGuide();

		expect( demo.getAttribute( 'data-template' ) ).toBe( 'basic' );
		expect( demo.textContent ).toContain(
			'One form handles sign-in and registration.'
		);
		expect( demo.textContent ).toContain( 'Mobile number' );
		expect( demo.textContent ).toContain( 'Verification code' );
		expect( demo.querySelector( 'form' ) ).toBeNull();
		expect( demo.querySelector( 'input, button, select, textarea' ) ).toBeNull();
	} );

	it( 'shows separate tabs only when registration fields exist', () => {
		const demo = renderGuide(
			createSettings( {
				advanced: {
					custom_fields: [
						{
							key: 'first_name',
							label: 'First name',
							type: 'text',
							required: true,
							options: [],
						},
					],
				},
			} )
		);

		expect( demo.querySelector( '.otp-usage-demo__tabs' ) ).not.toBeNull();
		expect( demo.textContent ).toContain( 'Sign in' );
		expect( demo.textContent ).toContain( 'Create account' );
	} );

	it( 'shows password-only mode without an OTP step', () => {
		const demo = renderGuide(
			createSettings( {
				login_register: {
					verification_mode: 'password',
					registration_enabled: false,
				},
			} )
		);

		expect( demo.textContent ).toContain( 'Password' );
		expect( demo.textContent ).toContain( 'Registration is disabled.' );
		expect( demo.textContent ).not.toContain( 'Verification code' );
		expect(
			demo.querySelector( '.otp-usage-demo__stages.is-static' )
		).not.toBeNull();
	} );



	it( 'shows password-only registration without custom fields', () => {
		const demo = renderGuide(
			createSettings( {
				login_register: {
					verification_mode: 'password',
					registration_enabled: true,
				},
			} )
		);

		expect(
			demo.querySelector( '.otp-usage-demo__register-link' )
		).not.toBeNull();
		expect( demo.textContent ).toContain( 'Create account' );
		expect( demo.textContent ).not.toContain( 'Verification code' );
	} );

	it( 'shows optional password and OTP in combined mode', () => {
		const demo = renderGuide(
			createSettings( {
				login_register: { verification_mode: 'both' },
			} )
		);

		expect( demo.textContent ).toContain( 'Password' );
		expect( demo.textContent ).toContain(
			'Use a password or continue with a code.'
		);
		expect( demo.textContent ).toContain( 'Verification code' );
	} );


	it( 'preserves RTL direction for the preview container', () => {
		const demo = renderGuide( createSettings(), 'rtl' );

		expect( demo.getAttribute( 'dir' ) ).toBe( 'rtl' );
	} );

	it( 'provides an accessible text alternative for the preview', () => {
		const demo = renderGuide();

		expect(
			demo.querySelector( '.otp-usage-demo__card' )?.getAttribute(
				'aria-hidden'
			)
		).toBe( 'true' );
		expect( demo.querySelector( '.screen-reader-text' )?.textContent ).toContain(
			'The preview shows phone entry followed by a verification-code step.'
		);
	} );

	it( 'documents the registered block and shortcode interfaces', () => {
		renderGuide();

		expect( container.textContent ).toContain(
			'melipayamak-otp/authentication'
		);
		expect( container.textContent ).toContain( '[melipayamak_otp_auth]' );
		expect( container.textContent ).toContain(
			'Add the form with the WordPress block editor'
		);
		expect( container.textContent ).toContain(
			'Add the form with a shortcode'
		);
		expect(
			container.querySelector( '.otp-usage-guide__block-illustration' )
		).not.toBeNull();
	} );

	it( 'copies the shortcode and announces the result', async () => {
		const previousClipboard = Object.getOwnPropertyDescriptor(
			navigator,
			'clipboard'
		);
		const writeText = jest.fn().mockResolvedValue( undefined );
		Object.defineProperty( navigator, 'clipboard', {
			configurable: true,
			value: { writeText },
		} );

		renderGuide();
		const copyButton = container.querySelector(
			'.otp-usage-guide__copy-button'
		) as HTMLButtonElement;

		await act( async () => {
			copyButton.click();
			await Promise.resolve();
		} );

		expect( writeText ).toHaveBeenCalledWith( '[melipayamak_otp_auth]' );
		expect(
			container.querySelector( '.otp-usage-guide__copy-status' )?.textContent
		).toBe( 'Shortcode copied.' );

		if ( previousClipboard ) {
			Object.defineProperty( navigator, 'clipboard', previousClipboard );
		} else {
			Reflect.deleteProperty( navigator, 'clipboard' );
		}
	} );

	it( 'uses the browser copy fallback when Clipboard API access fails', async () => {
		const previousClipboard = Object.getOwnPropertyDescriptor(
			navigator,
			'clipboard'
		);
		const previousExecCommand = Object.getOwnPropertyDescriptor(
			document,
			'execCommand'
		);
		const writeText = jest
			.fn()
			.mockRejectedValue( new Error( 'Clipboard unavailable.' ) );
		const execCommand = jest.fn().mockReturnValue( true );
		Object.defineProperty( navigator, 'clipboard', {
			configurable: true,
			value: { writeText },
		} );
		Object.defineProperty( document, 'execCommand', {
			configurable: true,
			value: execCommand,
		} );

		renderGuide();
		const copyButton = container.querySelector(
			'.otp-usage-guide__copy-button'
		) as HTMLButtonElement;

		await act( async () => {
			copyButton.click();
			await Promise.resolve();
		} );

		expect( execCommand ).toHaveBeenCalledWith( 'copy' );
		expect(
			container.querySelector( '.otp-usage-guide__copy-status' )?.textContent
		).toBe( 'Shortcode copied.' );
		expect( document.querySelector( 'textarea' ) ).toBeNull();

		if ( previousClipboard ) {
			Object.defineProperty( navigator, 'clipboard', previousClipboard );
		} else {
			Reflect.deleteProperty( navigator, 'clipboard' );
		}
		if ( previousExecCommand ) {
			Object.defineProperty( document, 'execCommand', previousExecCommand );
		} else {
			Reflect.deleteProperty( document, 'execCommand' );
		}
	} );

	it( 'announces when shortcode copying is unavailable', async () => {
		const previousClipboard = Object.getOwnPropertyDescriptor(
			navigator,
			'clipboard'
		);
		const previousExecCommand = Object.getOwnPropertyDescriptor(
			document,
			'execCommand'
		);
		Reflect.deleteProperty( navigator, 'clipboard' );
		Object.defineProperty( document, 'execCommand', {
			configurable: true,
			value: jest.fn().mockReturnValue( false ),
		} );

		renderGuide();
		const copyButton = container.querySelector(
			'.otp-usage-guide__copy-button'
		) as HTMLButtonElement;

		await act( async () => {
			copyButton.click();
			await Promise.resolve();
		} );

		expect(
			container.querySelector( '.otp-usage-guide__copy-status' )?.textContent
		).toBe( 'Copy failed. Select the shortcode text and copy it manually.' );
		expect(
			container.querySelector( '.otp-usage-guide__shortcode-control code' )
				?.textContent
		).toBe( '[melipayamak_otp_auth]' );

		if ( previousClipboard ) {
			Object.defineProperty( navigator, 'clipboard', previousClipboard );
		}
		if ( previousExecCommand ) {
			Object.defineProperty( document, 'execCommand', previousExecCommand );
		} else {
			Reflect.deleteProperty( document, 'execCommand' );
		}
	} );

	it( 'opens the Styles settings from the guide', () => {
		const onOpenStyles = jest.fn();
		renderGuide( createSettings(), 'ltr', onOpenStyles );

		const stylesButton = container.querySelector(
			'.otp-usage-guide__styles-button'
		) as HTMLButtonElement;

		act( () => stylesButton.click() );

		expect( onOpenStyles ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'uses the configured OTP length in the visual code preview', () => {
		const demo = renderGuide(
			createSettings( {
				otp: { length: 4 },
			} )
		);

		expect(
			demo.querySelectorAll( '.otp-usage-demo__digits span' )
		).toHaveLength( 4 );
	} );
} );

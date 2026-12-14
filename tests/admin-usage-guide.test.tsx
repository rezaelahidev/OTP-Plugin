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

	function renderGuide( settings = createSettings() ) {
		act( () => {
			root.render(
				<UsageGuide
					isOpen
					direction="ltr"
					settings={ settings }
					onFinish={ jest.fn() }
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

	it( 'previews the unified Basic login and registration flow without a real form', () => {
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

	it( 'shows separate login and registration tabs only when custom fields require separate forms', () => {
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

	it( 'reflects password-only mode and does not invent an OTP verification step', () => {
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



	it( 'shows the unified registration action for password-only sites without custom fields', () => {
		const demo = renderGuide(
			createSettings( {
				login_register: {
					verification_mode: 'password',
					registration_enabled: true,
				},
			} )
		);

		expect( demo.querySelector( '.otp-usage-demo__register-link' ) ).not.toBeNull();
		expect( demo.textContent ).toContain( 'Create account' );
		expect( demo.textContent ).not.toContain( 'Verification code' );
	} );

	it( 'shows both the optional password path and OTP continuation in combined mode', () => {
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

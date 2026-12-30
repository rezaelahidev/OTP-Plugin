import { __ } from '@wordpress/i18n';

export interface ChecklistSection {
	readonly heading: string;
	readonly items: readonly string[];
}

export interface TabDefinition {
	readonly id: string;
	readonly icon: string;
	readonly label: string;
	readonly description: string;
	readonly sections: readonly ChecklistSection[];
}

export const TAB_DEFINITIONS: readonly TabDefinition[] = [
	{
		id: 'dashboard',
		icon: 'layout-dashboard',
		label: __( 'Dashboard', 'melipayamak-otp' ),
		description: __(
			'A preview of the dashboard sections planned for this plugin.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'Dashboard checklist', 'melipayamak-otp' ),
				items: [
					__( 'Connection status', 'melipayamak-otp' ),
					__( 'Dedicated lines', 'melipayamak-otp' ),
					__( 'Today SMS sent (counter)', 'melipayamak-otp' ),
					__( 'Account credit', 'melipayamak-otp' ),
				],
			},
		],
	},
	{
		id: 'general',
		icon: 'settings',
		label: __( 'General', 'melipayamak-otp' ),
		description: __(
			'A preview of general messaging options planned for this plugin.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'General checklist', 'melipayamak-otp' ),
				items: [
					__( 'MeliPayamak Authentication', 'melipayamak-otp' ),
					__( 'OTP delivery provider', 'melipayamak-otp' ),
				],
			},
		],
	},
	{
		id: 'login-register',
		icon: 'users',
		label: __( 'Login/Register', 'melipayamak-otp' ),
		description: __(
			'A preview of login and registration sections planned for this plugin.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __(
					'Login and registration checklist',
					'melipayamak-otp'
				),
				items: [
					__(
						'Base section: template ID and line number',
						'melipayamak-otp'
					),
					__(
						'Login behavior and WordPress login path',
						'melipayamak-otp'
					),
					__(
						'Default user role after registration',
						'melipayamak-otp'
					),
					__(
						'Security settings and login attempt limits',
						'melipayamak-otp'
					),
					__(
						'Fallback login or registration methods',
						'melipayamak-otp'
					),
				],
			},
		],
	},
	{
		id: 'security',
		icon: 'shield-lock',
		label: __( 'Security', 'melipayamak-otp' ),
		description: __(
			'Account registration roles and login protection settings.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'Security checklist', 'melipayamak-otp' ),
				items: [
					__( 'Default registration role', 'melipayamak-otp' ),
					__( 'Maximum failed attempts', 'melipayamak-otp' ),
					__( 'Temporary lockout duration', 'melipayamak-otp' ),
				],
			},
		],
	},
	{
		id: 'otp-settings',
		icon: 'shield-check',
		label: __( 'OTP Settings', 'melipayamak-otp' ),
		description: __(
			'A preview of one-time passcode options planned for this plugin.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'OTP settings checklist', 'melipayamak-otp' ),
				items: [
					__( 'OTP length', 'melipayamak-otp' ),
					__( 'OTP expiration time', 'melipayamak-otp' ),
					__( 'Resend delay', 'melipayamak-otp' ),
					__( 'Sender mode', 'melipayamak-otp' ),
					__( 'Sender line', 'melipayamak-otp' ),
				],
			},
		],
	},
	{
		id: 'styles',
		icon: 'palette',
		label: __( 'Styles', 'melipayamak-otp' ),
		description: __(
			'A preview of login and registration appearance options planned for this plugin.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'Styles checklist', 'melipayamak-otp' ),
				items: [
					__( 'Enable or disable the logo', 'melipayamak-otp' ),
					__(
						'Enable or disable MeliPayamak copyright on login and registration forms',
						'melipayamak-otp'
					),
					__( 'Select style variations', 'melipayamak-otp' ),
				],
			},
		],
	},
	{
		id: 'woocommerce',
		icon: 'shopping-bag',
		label: __( 'WooCommerce Compatibility', 'melipayamak-otp' ),
		description: __(
			'A preview of possible WooCommerce-related settings. No WooCommerce behavior is active.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'WooCommerce checklist', 'melipayamak-otp' ),
				items: [
					__(
						'Change WooCommerce checkout behavior',
						'melipayamak-otp'
					),
					__(
						'Compatibility with WooCommerce billing phone metadata',
						'melipayamak-otp'
					),
					__( 'Require login before checkout', 'melipayamak-otp' ),
				],
			},
		],
	},
	{
		id: 'logs',
		icon: 'file-text',
		label: __( 'Logs', 'melipayamak-otp' ),
		description: __(
			'A preview of error reporting planned for future support workflows.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'Logs checklist', 'melipayamak-otp' ),
				items: [
					__(
						'Error reports to help debug end-user website issues',
						'melipayamak-otp'
					),
				],
			},
		],
	},
	{
		id: 'test',
		icon: 'send',
		label: __( 'Test', 'melipayamak-otp' ),
		description: __(
			'A preview of an SMS delivery test panel. No test form or delivery action is available.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'Test checklist', 'melipayamak-otp' ),
				items: [
					__(
						'SMS delivery test for administrators',
						'melipayamak-otp'
					),
				],
			},
		],
	},
	{
		id: 'advanced',
		icon: 'adjustments-horizontal',
		label: __( 'Advanced', 'melipayamak-otp' ),
		description: __(
			'A preview of advanced options planned for this plugin.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'Advanced checklist', 'melipayamak-otp' ),
				items: [
					__(
						'Custom fields for login and registration forms',
						'melipayamak-otp'
					),
					__(
						'Webhook during login or registration',
						'melipayamak-otp'
					),
					__( 'Redirect after login', 'melipayamak-otp' ),
				],
			},
		],
	},
];

export const TAB_IDS: readonly string[] = TAB_DEFINITIONS.map(
	( tab ) => tab.id
);

export function resolveActiveTabId(
	requestedId: string | null | undefined,
	allowedIds: readonly string[] = TAB_IDS,
	fallbackId = 'dashboard'
): string {
	return typeof requestedId === 'string' && allowedIds.includes( requestedId )
		? requestedId
		: fallbackId;
}

export function getNextTabId(
	currentTabId: string,
	key: string
): string | null {
	const currentIndex = TAB_IDS.indexOf( currentTabId );

	if ( currentIndex < 0 ) {
		return null;
	}

	let nextIndex: number;

	switch ( key ) {
		case 'ArrowDown':
			nextIndex = ( currentIndex + 1 ) % TAB_IDS.length;
			break;
		case 'ArrowUp':
			nextIndex = ( currentIndex - 1 + TAB_IDS.length ) % TAB_IDS.length;
			break;
		case 'Home':
			nextIndex = 0;
			break;
		case 'End':
			nextIndex = TAB_IDS.length - 1;
			break;
		default:
			return null;
	}

	return TAB_IDS[ nextIndex ] ?? null;
}

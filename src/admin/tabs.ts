import { __ } from '@wordpress/i18n';
import type { AdminIconName } from './components/AdminIcon';

export interface ChecklistSection {
	readonly heading: string;
	readonly items: readonly string[];
}

export interface TabDefinition {
	readonly id: string;
	readonly label: string;
	readonly icon: AdminIconName;
	readonly description: string;
	readonly sections: readonly ChecklistSection[];
}

export const TAB_DEFINITIONS: readonly TabDefinition[] = [
	{
		id: 'dashboard',
		icon: 'layout-dashboard',
		label: __( 'Dashboard', 'melipayamak-otp' ),
		description: __(
			'Review provider readiness and the account information currently available to the plugin.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'Dashboard checklist', 'melipayamak-otp' ),
				items: [
					__( 'Connection status', 'melipayamak-otp' ),
					__( 'Active lines', 'melipayamak-otp' ),
					__( 'Today SMS sent (counter)', 'melipayamak-otp' ),
					__( 'Today SMS received (counter)', 'melipayamak-otp' ),
					__(
						'Purchased MeliPayamak panel credits and entitlements',
						'melipayamak-otp'
					),
				],
			},
		],
	},
	{
		id: 'general',
		icon: 'settings',
		label: __( 'General', 'melipayamak-otp' ),
		description: __(
			'Configure MeliPayamak credentials, provider authentication, and approved OTP message delivery.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'General checklist', 'melipayamak-otp' ),
				items: [
					__(
						'MeliPayamak requirements to send SMS',
						'melipayamak-otp'
					),
					__( 'MeliPayamak credential profiles', 'melipayamak-otp' ),
					__(
						'OTP delivery method and approved pattern configuration',
						'melipayamak-otp'
					),
				],
			},
		],
	},
	{
		id: 'login-register',
		icon: 'users',
		label: __( 'Login/Register', 'melipayamak-otp' ),
		description: __(
			'Set login and registration policies, registration fields, account roles, security safeguards, and the post-login destination.',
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
						'Registration custom fields',
						'melipayamak-otp'
					),
					__( 'Post-login destination', 'melipayamak-otp' ),
				],
			},
		],
	},
	{
		id: 'otp-settings',
		icon: 'shield-check',
		label: __( 'OTP Settings', 'melipayamak-otp' ),
		description: __(
			'Configure OTP lifetime, sender settings, message routing, and fallback delivery methods.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'OTP settings checklist', 'melipayamak-otp' ),
				items: [
					__( 'OTP length', 'melipayamak-otp' ),
					__( 'OTP expiration time', 'melipayamak-otp' ),
					__( 'Resend delay', 'melipayamak-otp' ),
					__(
						'Send from: specific line, service, shared line, smart backup lines, or voice',
						'melipayamak-otp'
					),
					__( 'Message routing preferences', 'melipayamak-otp' ),
					__( 'Fallback delivery methods', 'melipayamak-otp' ),
				],
			},
		],
	},
	{
		id: 'styles',
		icon: 'palette',
		label: __( 'Styles', 'melipayamak-otp' ),
		description: __(
			'Customize the shared authentication form template, branding, and layout.',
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
			'Control how OTP-Plugin works alongside WooCommerce checkout and billing data.',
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
		icon: 'scroll-text',
		label: __( 'Logs', 'melipayamak-otp' ),
		description: __(
			'Choose whether the plugin records diagnostic events for support.',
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
			'Send a controlled test OTP to verify the configured delivery provider.',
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
		icon: 'sliders-horizontal',
		label: __( 'Advanced', 'melipayamak-otp' ),
		description: __(
			'Configure technical webhook integration options.',
			'melipayamak-otp'
		),
		sections: [
			{
				heading: __( 'Advanced checklist', 'melipayamak-otp' ),
				items: [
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

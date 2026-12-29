import { __ } from '@wordpress/i18n';

export type DashboardConnectionStatus =
	| 'unconfigured'
	| 'connected'
	| 'disconnected'
	| 'unavailable'
	| 'error';

export type DashboardConnectionSnapshot = {
	connection: {
		status: DashboardConnectionStatus;
		checked_at: string | null;
	};
	fetched_at: string;
	stale: boolean;
};

export type DashboardMetricStatus = 'available' | 'unavailable' | 'error';

type DashboardCountMetric = {
	status: DashboardMetricStatus;
	count: number | null;
};

type DashboardCreditMetric = {
	status: DashboardMetricStatus;
	amount: string | null;
	unit: 'rial' | null;
};

type DashboardDedicatedLinesMetric = {
	status: DashboardMetricStatus;
	items: string[];
};

export type DashboardAccountOverviewSnapshot = DashboardConnectionSnapshot & {
	dedicated_lines: DashboardDedicatedLinesMetric;
	today_sent: DashboardCountMetric;
	credits: DashboardCreditMetric;
};

export function isDashboardConnectionSnapshot(
	value: unknown
): value is DashboardConnectionSnapshot {
	if ( ! value || typeof value !== 'object' ) {
		return false;
	}

	const snapshot = value as Partial< DashboardConnectionSnapshot >;
	const connection = snapshot.connection;

	return (
		Boolean( connection ) &&
		typeof connection === 'object' &&
		[
			'unconfigured',
			'connected',
			'disconnected',
			'unavailable',
			'error',
		].includes( connection.status ) &&
		( connection.checked_at === null ||
			typeof connection.checked_at === 'string' ) &&
		typeof snapshot.fetched_at === 'string' &&
		typeof snapshot.stale === 'boolean'
	);
}

function isCountMetric( value: unknown ): value is DashboardCountMetric {
	if ( ! value || typeof value !== 'object' ) {
		return false;
	}

	const metric = value as Partial< DashboardCountMetric >;
	if (
		! [ 'available', 'unavailable', 'error' ].includes(
			metric.status as string
		)
	) {
		return false;
	}

	if ( metric.status === 'available' ) {
		return (
			typeof metric.count === 'number' &&
			Number.isSafeInteger( metric.count ) &&
			metric.count >= 0
		);
	}

	return metric.count === null;
}

function isCreditMetric( value: unknown ): value is DashboardCreditMetric {
	if ( ! value || typeof value !== 'object' ) {
		return false;
	}
	const metric = value as Partial< DashboardCreditMetric >;
	return (
		[ 'available', 'unavailable', 'error' ].includes(
			metric.status as string
		) &&
		( metric.amount === null ||
			( typeof metric.amount === 'string' &&
				/^\d+(?:\.\d+)?$/.test( metric.amount ) ) ) &&
		( metric.unit === null || metric.unit === 'rial' ) &&
		( metric.status === 'available'
			? typeof metric.amount === 'string' &&
			  metric.amount.length > 0 &&
			  metric.unit === 'rial'
			: metric.amount === null && metric.unit === null )
	);
}

function isDedicatedLinesMetric(
	value: unknown
): value is DashboardDedicatedLinesMetric {
	if ( ! value || typeof value !== 'object' ) {
		return false;
	}
	const metric = value as Partial< DashboardDedicatedLinesMetric >;
	return (
		[ 'available', 'unavailable', 'error' ].includes(
			metric.status as string
		) &&
		Array.isArray( metric.items ) &&
		metric.items.every(
			( item ) => typeof item === 'string' && item.trim().length > 0
		) &&
		( metric.status === 'available' || metric.items.length === 0 )
	);
}

export function isDashboardAccountOverviewSnapshot(
	value: unknown
): value is DashboardAccountOverviewSnapshot {
	if ( ! isDashboardConnectionSnapshot( value ) ) {
		return false;
	}

	const snapshot = value as Partial< DashboardAccountOverviewSnapshot >;
	return (
		isDedicatedLinesMetric( snapshot.dedicated_lines ) &&
		isCountMetric( snapshot.today_sent ) &&
		! Object.prototype.hasOwnProperty.call( snapshot.today_sent, 'date' ) &&
		! Object.prototype.hasOwnProperty.call(
			snapshot.today_sent,
			'timezone'
		) &&
		isCreditMetric( snapshot.credits )
	);
}

export function getDashboardConnectionCopy(
	status: DashboardConnectionStatus
): { label: string; description: string } {
	switch ( status ) {
		case 'connected':
			return {
				label: __( 'Connection established', 'melipayamak-otp' ),
				description: __(
					'Your website is connected to your MeliPayamak account.',
					'melipayamak-otp'
				),
			};
		case 'disconnected':
			return {
				label: __(
					'Login details were not accepted',
					'melipayamak-otp'
				),
				description: __(
					'MeliPayamak did not accept the saved login details. Check your username and web-service password in General settings.',
					'melipayamak-otp'
				),
			};
		case 'unconfigured':
			return {
				label: __( 'Account details not entered', 'melipayamak-otp' ),
				description: __(
					'Enter your MeliPayamak web-service username and password in General settings to view your account information.',
					'melipayamak-otp'
				),
			};
		case 'error':
			return {
				label: __(
					'Connection could not be checked',
					'melipayamak-otp'
				),
				description: __(
					'MeliPayamak returned an unexpected response, so we could not check the connection. Please try again later.',
					'melipayamak-otp'
				),
			};
		case 'unavailable':
		default:
			return {
				label: __( 'Connection status unavailable', 'melipayamak-otp' ),
				description: __(
					'We could not reach MeliPayamak to check your account. Please try again in a little while.',
					'melipayamak-otp'
				),
			};
	}
}

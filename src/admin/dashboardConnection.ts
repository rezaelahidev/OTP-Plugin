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
	unit: string | null;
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
	return (
		[ 'available', 'unavailable', 'error' ].includes(
			metric.status as string
		) &&
		( metric.count === null ||
			( Number.isSafeInteger( metric.count ) && metric.count >= 0 ) ) &&
		( metric.status === 'available' ? metric.count !== null : metric.count === null )
	);
}

function isCreditMetric( value: unknown ): value is DashboardCreditMetric {
	if ( ! value || typeof value !== 'object' ) {
		return false;
	}
	const metric = value as Partial< DashboardCreditMetric >;
	return (
		[ 'available', 'unavailable', 'error' ].includes( metric.status as string ) &&
		( metric.amount === null ||
			( typeof metric.amount === 'string' &&
				/^\d+(?:\.\d+)?$/.test( metric.amount ) ) ) &&
		( metric.unit === null ||
			( typeof metric.unit === 'string' && metric.unit.trim().length > 0 ) ) &&
		( metric.status === 'available'
			? typeof metric.amount === 'string' && metric.amount.length > 0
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
		! Object.prototype.hasOwnProperty.call( snapshot.today_sent, 'timezone' ) &&
		isCreditMetric( snapshot.credits )
	);
}

export function getDashboardConnectionCopy(
	status: DashboardConnectionStatus
): { label: string; description: string } {
	switch ( status ) {
		case 'connected':
			return {
				label: __( 'Connected', 'melipayamak-otp' ),
				description: __(
					'The provider confirmed the account connection using a read-only check.',
					'melipayamak-otp'
				),
			};
		case 'disconnected':
			return {
				label: __( 'Credentials rejected', 'melipayamak-otp' ),
				description: __(
					'The provider rejected the saved credentials. Review the Legacy WebService profile in General settings.',
					'melipayamak-otp'
				),
			};
		case 'unconfigured':
			return {
				label: __( 'Not configured', 'melipayamak-otp' ),
				description: __(
					'Select the Legacy WebService profile and configure its credentials in General settings.',
					'melipayamak-otp'
				),
			};
		case 'error':
			return {
				label: __( 'Could not verify', 'melipayamak-otp' ),
				description: __(
					'The provider returned an unexpected response. The connection status could not be verified.',
					'melipayamak-otp'
				),
			};
		case 'unavailable':
		default:
			return {
				label: __( 'Status unavailable', 'melipayamak-otp' ),
				description: __(
					'The provider connection has not been verified. Account information is currently unavailable.',
					'melipayamak-otp'
				),
			};
	}
}

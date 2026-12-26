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

type DashboardPurchasedEntitlements = {
	status: DashboardMetricStatus;
	items: Array<{ label: string }>;
};

export type DashboardAccountOverviewSnapshot = DashboardConnectionSnapshot & {
	dedicated_lines: DashboardCountMetric & { items: unknown[] };
	today_sent: DashboardCountMetric & {
		date: string | null;
		timezone: string | null;
	};
	credits: DashboardCreditMetric;
	purchased_entitlements: DashboardPurchasedEntitlements;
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
		( metric.status !== 'available' || metric.count !== null )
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
				/^\\d+(?:\\.\\d+)?$/.test( metric.amount ) ) ) &&
		( metric.unit === null ||
			( typeof metric.unit === 'string' && metric.unit.trim().length > 0 ) ) &&
		( metric.status !== 'available' ||
			( typeof metric.amount === 'string' &&
				metric.amount.length > 0 &&
				typeof metric.unit === 'string' &&
				metric.unit.trim().length > 0 ) )
	);
}

function isPurchasedEntitlements(
	value: unknown
): value is DashboardPurchasedEntitlements {
	if ( ! value || typeof value !== 'object' ) {
		return false;
	}
	const metric = value as Partial< DashboardPurchasedEntitlements >;
	return (
		[ 'available', 'unavailable', 'error' ].includes( metric.status as string ) &&
		Array.isArray( metric.items ) &&
		metric.items.every(
			( item ) =>
				Boolean( item ) &&
				typeof item === 'object' &&
				typeof ( item as { label?: unknown } ).label === 'string' &&
				( item as { label: string } ).label.trim().length > 0
		)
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
		isCountMetric( snapshot.dedicated_lines ) &&
		Array.isArray( snapshot.dedicated_lines.items ) &&
		isCountMetric( snapshot.today_sent ) &&
		isCreditMetric( snapshot.credits ) &&
		isPurchasedEntitlements( snapshot.purchased_entitlements ) &&
		( snapshot.today_sent.date === null ||
			typeof snapshot.today_sent.date === 'string' ) &&
		( snapshot.today_sent.timezone === null ||
			typeof snapshot.today_sent.timezone === 'string' ) &&
		( snapshot.today_sent.status !== 'available' ||
			( typeof snapshot.today_sent.date === 'string' &&
				snapshot.today_sent.date.length > 0 &&
				typeof snapshot.today_sent.timezone === 'string' &&
				snapshot.today_sent.timezone.length > 0 ) )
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

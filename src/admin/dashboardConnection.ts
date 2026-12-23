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

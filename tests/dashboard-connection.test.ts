jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

import {
	getDashboardConnectionCopy,
	isDashboardConnectionSnapshot,
	type DashboardConnectionSnapshot,
} from '../src/admin/dashboardConnection';

const createSnapshot = (
	status: DashboardConnectionSnapshot[ 'connection' ][ 'status' ]
): DashboardConnectionSnapshot => ( {
	connection: { status, checked_at: null },
	fetched_at: '2026-12-24T00:00:00+00:00',
	stale: false,
} );

describe( 'dashboard connection status contract', () => {
	it.each( [
		'unconfigured',
		'connected',
		'disconnected',
		'unavailable',
		'error',
	] as const )( 'accepts the documented %s state', ( status ) => {
		expect( isDashboardConnectionSnapshot( createSnapshot( status ) ) ).toBe(
			true
		);
		expect( getDashboardConnectionCopy( status ).label ).toBeTruthy();
		expect(
			getDashboardConnectionCopy( status ).description
		).toBeTruthy();
	} );

	it( 'rejects malformed or unknown provider states', () => {
		expect( isDashboardConnectionSnapshot( null ) ).toBe( false );
		expect(
			isDashboardConnectionSnapshot( {
				connection: { status: 'pending', checked_at: null },
				fetched_at: '2026-12-24T00:00:00+00:00',
				stale: false,
			} )
		).toBe( false );
		expect(
			isDashboardConnectionSnapshot( {
				connection: { status: 'connected', checked_at: 123 },
				fetched_at: '2026-12-24T00:00:00+00:00',
				stale: false,
			} )
		).toBe( false );
	} );

	it( 'does not describe unverified credentials as a disconnected connection', () => {
		expect(
			getDashboardConnectionCopy( 'unavailable' ).label
		).toBe( 'Status unavailable' );
		expect(
			getDashboardConnectionCopy( 'unconfigured' ).label
		).toBe( 'Not configured' );
	} );
} );

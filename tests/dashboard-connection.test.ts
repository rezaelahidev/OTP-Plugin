jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

import {
	getDashboardConnectionCopy,
	isDashboardAccountOverviewSnapshot,
	isDashboardConnectionSnapshot,
	type DashboardAccountOverviewSnapshot,
	type DashboardConnectionSnapshot,
} from '../src/admin/dashboardConnection';

const createConnection = (
	status: DashboardConnectionSnapshot[ 'connection' ][ 'status' ]
): DashboardConnectionSnapshot => ( {
	connection: { status, checked_at: null },
	fetched_at: '2026-12-24T00:00:00+00:00',
	stale: false,
} );

const createOverview = (): DashboardAccountOverviewSnapshot => ( {
	...createConnection( 'unavailable' ),
	dedicated_lines: { status: 'unavailable', items: [] },
	today_sent: { status: 'unavailable', count: null },
	credits: { status: 'unavailable', amount: null, unit: null },
} );

describe( 'dashboard account overview contract', () => {
	it.each( [
		'unconfigured',
		'connected',
		'disconnected',
		'unavailable',
		'error',
	] as const )( 'accepts the documented %s connection state', ( status ) => {
		expect( isDashboardConnectionSnapshot( createConnection( status ) ) ).toBe(
			true
		);
		expect( getDashboardConnectionCopy( status ).label ).toBeTruthy();
		expect( getDashboardConnectionCopy( status ).description ).toBeTruthy();
	} );

	it( 'accepts unavailable metrics without inventing zero counts', () => {
		const overview = createOverview();
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
		expect( overview.dedicated_lines.items ).toEqual( [] );
		expect( overview.today_sent.count ).toBeNull();
	} );

	it( 'accepts and preserves provider-returned dedicated line strings', () => {
		const overview = createOverview();
		overview.dedicated_lines = {
			status: 'available',
			items: [ '5000...', '+982100000000' ],
		};
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
		expect( overview.dedicated_lines.items ).toHaveLength( 2 );
	} );

	it( 'accepts an explicitly empty dedicated-line list', () => {
		const overview = createOverview();
		overview.dedicated_lines = { status: 'available', items: [] };
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
	} );

	it( 'rejects malformed dedicated-line entries', () => {
		const overview = createOverview();
		expect(
			isDashboardAccountOverviewSnapshot( {
				...overview,
				dedicated_lines: {
					status: 'available',
					items: [ '5000...', '' ],
				},
			} )
		).toBe( false );
		expect(
			isDashboardAccountOverviewSnapshot( {
				...overview,
				dedicated_lines: {
					status: 'available',
					items: [ 5000 ],
				},
			} )
		).toBe( false );
	} );

	it( 'accepts the provider daily sent counter without a local date or timezone', () => {
		const overview = createOverview();
		overview.today_sent = { status: 'available', count: 0 };
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
		overview.today_sent = { status: 'available', count: 12 };
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
	} );

	it( 'rejects negative or missing available daily counts', () => {
		const overview = createOverview();
		expect(
			isDashboardAccountOverviewSnapshot( {
				...overview,
				today_sent: { status: 'available', count: -1 },
			} )
		).toBe( false );
		expect(
			isDashboardAccountOverviewSnapshot( {
				...overview,
				today_sent: { status: 'available', count: null },
			} )
		).toBe( false );
	} );

	it( 'accepts GetCredit2 balances with the documented rial unit', () => {
		const overview = createOverview();
		overview.credits = { status: 'available', amount: '1250.50', unit: 'rial' };
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
	} );

	it( 'requires the rial unit for an available credit balance', () => {
		const overview = createOverview();
		overview.credits = { status: 'available', amount: '1250', unit: null };
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( false );
		overview.credits = { status: 'available', amount: '1250', unit: 'toman' as never };
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( false );
	} );

	it( 'rejects malformed credit amounts', () => {
		const overview = createOverview();
		overview.credits = { status: 'available', amount: '1,250', unit: 'rial' };
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( false );
	} );

	it( 'rejects obsolete daily date and timezone fields', () => {
		const overview = createOverview();
		expect(
			isDashboardAccountOverviewSnapshot( {
				...overview,
				today_sent: {
					status: 'available',
					count: 12,
					date: '2026-12-24',
					timezone: 'Asia/Tehran',
				},
			} )
		).toBe( false );
	} );

	it( 'rejects missing metrics and malformed snapshots', () => {
		const overview = createOverview();
		expect(
			isDashboardAccountOverviewSnapshot( {
				...overview,
				today_sent: undefined,
			} )
		).toBe( false );
		expect(
			isDashboardAccountOverviewSnapshot( {
				...overview,
				dedicated_lines: undefined,
			} )
		).toBe( false );
	} );
} );

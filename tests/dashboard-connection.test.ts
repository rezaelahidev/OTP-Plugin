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
	dedicated_lines: { status: 'unavailable', count: null, items: [] },
	today_sent: {
		status: 'unavailable',
		count: null,
		date: null,
		timezone: null,
	},
	credits: { status: 'unavailable', amount: null, unit: null },
	purchased_entitlements: { status: 'unavailable', items: [] },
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
		expect( overview.dedicated_lines.count ).toBeNull();
		expect( overview.today_sent.count ).toBeNull();
	} );

	it( 'accepts verified zero counts as real provider values', () => {
		const overview = createOverview();
		overview.dedicated_lines = {
			status: 'available',
			count: 0,
			items: [],
		};
		overview.today_sent = {
			status: 'available',
			count: 0,
			date: '2026-12-24',
			timezone: 'Asia/Tehran',
		};
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
	} );

	it( 'accepts provider credit values without inventing a unit', () => {
		const overview = createOverview();
		overview.credits = { status: 'available', amount: '1250.50', unit: 'SMS credits' };
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
		overview.credits.unit = null;
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
	} );

	it( 'accepts provider-defined purchased entitlement labels', () => {
		const overview = createOverview();
		overview.purchased_entitlements = {
			status: 'available',
			items: [ { label: 'Dedicated service access' } ],
		};
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( true );
	} );

	it( 'rejects malformed credit amounts and entitlement labels', () => {
		const overview = createOverview();
		overview.credits = { status: 'available', amount: '1,250', unit: 'SMS credits' };
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( false );
		overview.credits = { status: 'unavailable', amount: null, unit: null };
		overview.purchased_entitlements = {
			status: 'available',
			items: [ { label: 'Dedicated service' }, { label: '' } ],
		};
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( false );
	} );

	it( 'requires provider reporting date and timezone for an available daily count', () => {
		const overview = createOverview();
		overview.today_sent = {
			status: 'available',
			count: 12,
			date: null,
			timezone: null,
		};
		expect( isDashboardAccountOverviewSnapshot( overview ) ).toBe( false );
	} );

	it( 'rejects missing metrics and malformed counts', () => {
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
				dedicated_lines: {
					status: 'available',
					count: -1,
					items: [],
				},
			} )
		).toBe( false );
		expect(
			isDashboardAccountOverviewSnapshot( {
				...overview,
				today_sent: {
					status: 'available',
					count: null,
					date: null,
					timezone: null,
				},
			} )
		).toBe( false );
	} );
} );

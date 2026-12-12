jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

import {
	buildLogsUrl,
	formatLogDate,
	getLogSummary,
	isValidDateRange,
	jalaliDateToIso,
	type LogFilters,
	type LogRecord,
} from '../src/admin/components/logsUtils';
import {
	formatJalaliDate,
	getJalaliCalendarMonth,
	getJalaliCalendarNavigation,
	getJalaliCalendarMonthStart,
	getJalaliWeekdayLabels,
	shiftJalaliCalendarMonth,
} from '../src/admin/components/jalaliCalendar';

describe( 'operational logs viewer helpers', () => {
	it( 'validates paired UTC dates and the API maximum range', () => {
		const base: LogFilters = {
			severity: '',
			category: '',
			event: '',
			date_from: '',
			date_to: '',
		};
		expect( isValidDateRange( base ) ).toBe( true );
		expect( isValidDateRange( { ...base, date_from: '2026-01-01' } ) ).toBe( false );
		expect(
			isValidDateRange( {
				...base,
				date_from: '2026-01-01',
				date_to: '2026-02-01',
			} )
		).toBe( true );
		expect(
			isValidDateRange( {
				...base,
				date_from: '2026-01-01',
				date_to: '2026-02-02',
			} )
		).toBe( false );
		expect(
			isValidDateRange( {
				...base,
				date_from: '2026-02-01',
				date_to: '2026-01-01',
			} )
		).toBe( false );
	} );

	it( 'converts Jalali dates to Gregorian API dates, including Persian digits', () => {
		expect( jalaliDateToIso( '1405/01/01' ) ).toBe( '2026-03-21' );
		expect( jalaliDateToIso( '۱۴۰۵/۰۱/۰۱' ) ).toBe( '2026-03-21' );
		expect( jalaliDateToIso( '١٤٠٥-٠١-٠١' ) ).toBe( '2026-03-21' );
		expect( jalaliDateToIso( '1403/12/30' ) ).toBe( '2025-03-20' );
		expect( jalaliDateToIso( '1404/13/01' ) ).toBeNull();
		expect( jalaliDateToIso( '1404/12/30' ) ).toBeNull();
		expect( jalaliDateToIso( '1405/01/32' ) ).toBeNull();
		expect( jalaliDateToIso( 'not-a-date' ) ).toBeNull();
	} );

	it(
		'builds selectable Jalali calendar months and navigates across year boundaries',
		() => {
			const farvardin = getJalaliCalendarMonth( '2026-03-21' );
			expect( farvardin.dates[ 0 ] ).toBe( '2026-03-21' );
			expect( farvardin.dates[ 30 ] ).toBe( '2026-04-20' );
			expect( farvardin.dates[ 31 ] ).toBeNull();
			expect( formatJalaliDate( '2026-03-21' ) ).toContain( '۱۴۰۵' );
			expect( getJalaliWeekdayLabels() ).toHaveLength( 7 );
			expect(
				shiftJalaliCalendarMonth( '2026-03-21', 1 )
			).toBe( '2026-04-21' );
			expect(
				shiftJalaliCalendarMonth( '2026-03-21', -1 )
			).toBe( '2026-02-20' );
			const navigation = getJalaliCalendarNavigation( '2026-03-21' );
			expect( navigation.year ).toBe( 1405 );
			expect( navigation.month ).toBe( 1 );
			expect( navigation.months ).toHaveLength( 12 );
			expect( navigation.years ).toContain( 1405 );
			expect( getJalaliCalendarMonthStart( 1405, 7 ) ).toBe( '2026-09-23' );
		}
	);

	it( 'serializes only the supported server filters and cursor parameters', () => {
		const filters: LogFilters = {
			severity: 'error',
			category: 'delivery',
			event: 'authentication.delivery_failed',
			date_from: '2026-12-01',
			date_to: '2026-12-12',
		};
		const url = new URL(
			buildLogsUrl( '/wp-json/melipayamak-otp/v1/logs', filters, 500 ),
			window.location.origin
		);
		expect( url.searchParams.get( 'page_size' ) ).toBe( '25' );
		expect( url.searchParams.get( 'severity' ) ).toBe( 'error' );
		expect( url.searchParams.get( 'category' ) ).toBe( 'delivery' );
		expect( url.searchParams.get( 'event' ) ).toBe(
			'authentication.delivery_failed'
		);
		expect( url.searchParams.get( 'date_from' ) ).toBe( '2026-12-01' );
		expect( url.searchParams.get( 'date_to' ) ).toBe( '2026-12-12' );
		expect( url.searchParams.get( 'before_id' ) ).toBe( '500' );
		expect( url.searchParams.has( 'search' ) ).toBe( false );
	} );

	it( 'builds summaries only from fixed, allowlisted values', () => {
		const record: LogRecord = {
			id: 42,
			created_at: '2026-12-12 08:00:00',
			severity: 'error',
			category: 'delivery',
			event: 'authentication.delivery_failed',
			component: 'otp',
			reason: 'delivery_rejected',
			status_code: 503,
			status_label: null,
			count: null,
			batch: null,
		};
		expect( getLogSummary( record ) ).toBe(
			'Provider rejected the delivery request · Status code: 503'
		);
		expect( getLogSummary( { ...record, reason: 'untrusted-free-text' } ) ).toBe(
			'Status code: 503'
		);
	} );

	it( 'treats persisted timestamps as UTC before localized formatting', () => {
		expect( formatLogDate( '2026-12-12 08:00:00', '+03:30', 'en-US' ) ).toContain( '11:30' );
	} );
} );

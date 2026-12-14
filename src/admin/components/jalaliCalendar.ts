/**
 * Jalali calendar helpers for the Logs date filters.
 *
 * The Persian calendar is provided by the browser's ICU implementation.
 * All values crossing the API boundary remain Gregorian ISO dates.
 */

import { jalaliDateToIso } from './logsUtils';

const DAY_MS = 86400000;

type PersianDateParts = {
	year: number;
	month: number;
	day: number;
};

export type JalaliCalendarMonth = {
	label: string;
	year: number;
	month: number;
	dates: Array< string | null >;
};

export type JalaliCalendarNavigation = {
	year: number;
	month: number;
	months: Array< { value: number; label: string } >;
	years: number[];
};

const persianPartsFormatter = new Intl.DateTimeFormat(
	'en-US-u-ca-persian-nu-latn',
	{
		calendar: 'persian',
		numberingSystem: 'latn',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		timeZone: 'UTC',
	}
);

function getPersianDateParts( value: string ): PersianDateParts {
	const date = new Date( value + 'T00:00:00.000Z' );
	const parts = Object.fromEntries(
		persianPartsFormatter
			.formatToParts( date )
			.filter( ( part ) =>
				[ 'year', 'month', 'day' ].includes( part.type )
			)
			.map( ( part ) => [ part.type, Number( part.value ) ] )
	) as Partial< PersianDateParts >;

	if (
		! Number.isInteger( parts.year ) ||
		! Number.isInteger( parts.month ) ||
		! Number.isInteger( parts.day )
	) {
		throw new Error( 'Unable to resolve the Persian calendar date.' );
	}

	return parts as PersianDateParts;
}

export function getJalaliCalendarMonthStart(
	year: number,
	month: number
): string {
	if (
		! Number.isInteger( year ) ||
		! Number.isInteger( month ) ||
		year < 1200 ||
		year > 1600 ||
		month < 1 ||
		month > 12
	) {
		throw new Error( 'Invalid Persian calendar month.' );
	}
	const iso = jalaliDateToIso(
		`${ year }/${ String( month ).padStart( 2, '0' ) }/01`
	);
	if ( ! iso ) {
		throw new Error( 'Unable to resolve the Persian calendar month.' );
	}
	return iso;
}

/**
 * Builds a six-week Jalali calendar grid for the month containing an ISO date.
 *
 * @param value Gregorian ISO date used to identify the Jalali month.
 */
export function getJalaliCalendarMonth( value: string ): JalaliCalendarMonth {
	const parts = getPersianDateParts( value );
	const firstDay = getJalaliCalendarMonthStart( parts.year, parts.month );
	const nextMonth =
		parts.month === 12
			? getJalaliCalendarMonthStart( parts.year + 1, 1 )
			: getJalaliCalendarMonthStart( parts.year, parts.month + 1 );
	const firstTimestamp = Date.parse( firstDay + 'T00:00:00.000Z' );
	const nextTimestamp = Date.parse( nextMonth + 'T00:00:00.000Z' );
	const dayCount = Math.round( ( nextTimestamp - firstTimestamp ) / DAY_MS );
	// Persian weeks begin on Saturday; the RTL grid places the first cell at the right.
	const weekdayOffset = ( new Date( firstTimestamp ).getUTCDay() + 1 ) % 7;
	const dates = Array.from( { length: 42 }, ( _, index ) => {
		const day = index - weekdayOffset;
		if ( day < 0 || day >= dayCount ) {
			return null;
		}
		return new Date( firstTimestamp + day * DAY_MS )
			.toISOString()
			.slice( 0, 10 );
	} );

	return {
		label: new Intl.DateTimeFormat( 'fa-IR-u-ca-persian', {
			year: 'numeric',
			month: 'long',
			timeZone: 'UTC',
		} ).format( new Date( firstTimestamp ) ),
		year: parts.year,
		month: parts.month,
		dates,
	};
}

/**
 * Returns the current Jalali calendar year.
 */
export function getCurrentJalaliYear(): number {
	return getPersianDateParts( getLocalTodayIso() ).year;
}

/**
 * Supplies direct month/year selector options for the calendar header.
 *
 * @param value Gregorian ISO date identifying the visible Jalali month.
 */
export function getJalaliCalendarNavigation(
	value: string
): JalaliCalendarNavigation {
	const { year, month } = getPersianDateParts( value );
	const currentYear = getCurrentJalaliYear();
	const months = Array.from( { length: 12 }, ( _, index ) => {
		const monthNumber = index + 1;
		const monthStart = getJalaliCalendarMonthStart( year, monthNumber );
		return {
			value: monthNumber,
			label: new Intl.DateTimeFormat( 'fa-IR-u-ca-persian', {
				month: 'long',
				timeZone: 'UTC',
			} ).format( new Date( monthStart + 'T00:00:00.000Z' ) ),
		};
	} );

	return {
		year,
		month,
		months,
		years: Array.from(
			{ length: 21 },
			( _, index ) => currentYear - 20 + index
		),
	};
}

/**
 * Returns the first Gregorian day of a month offset from the supplied Jalali date.
 *
 * @param value  Gregorian ISO date identifying the current Jalali month.
 * @param amount Number of Jalali months to move backward or forward.
 */
export function shiftJalaliCalendarMonth(
	value: string,
	amount: number
): string {
	const parts = getPersianDateParts( value );
	const monthIndex = parts.year * 12 + parts.month - 1 + amount;
	const year = Math.floor( monthIndex / 12 );
	const month = ( monthIndex % 12 ) + 1;
	return getJalaliCalendarMonthStart( year, month );
}

/**
 * Formats a Gregorian ISO date using Persian calendar numerals and ordering.
 *
 * @param value Gregorian ISO date.
 */
export function formatJalaliDate( value: string ): string {
	return new Intl.DateTimeFormat( 'fa-IR-u-ca-persian', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		timeZone: 'UTC',
	} ).format( new Date( value + 'T00:00:00.000Z' ) );
}

/**
 * Formats the day number of a Gregorian ISO date using Persian numerals.
 *
 * @param value Gregorian ISO date.
 */
export function formatJalaliDay( value: string ): string {
	return new Intl.DateTimeFormat( 'fa-IR', {
		day: 'numeric',
		timeZone: 'UTC',
	} ).format( new Date( value + 'T00:00:00.000Z' ) );
}

/**
 * Returns Persian weekday labels ordered from Saturday through Friday.
 */
export function getJalaliWeekdayLabels(): string[] {
	const saturday = Date.UTC( 2026, 2, 21 );
	const formatter = new Intl.DateTimeFormat( 'fa-IR', {
		weekday: 'short',
		timeZone: 'UTC',
	} );
	return Array.from( { length: 7 }, ( _, index ) =>
		formatter.format( new Date( saturday + index * DAY_MS ) )
	);
}

/**
 * Returns the browser's local current date as a Gregorian ISO date.
 */
export function getLocalTodayIso(): string {
	const today = new Date();
	return [
		today.getFullYear(),
		String( today.getMonth() + 1 ).padStart( 2, '0' ),
		String( today.getDate() ).padStart( 2, '0' ),
	].join( '-' );
}

/**
 * External dependencies.
 */
import { __ } from '@wordpress/i18n';

export type LogRecord = {
	id: number;
	created_at: string;
	severity: 'info' | 'warning' | 'error';
	category: string;
	event: string;
	component: string | null;
	reason: string | null;
	status_code: number | null;
	status_label: string | null;
	count: number | null;
	batch: number | null;
};

export type LogsResponse = {
	items: LogRecord[];
	has_more: boolean;
	next_cursor: number | null;
};

export type LogFilters = {
	severity: string;
	category: string;
	event: string;
	date_from: string;
	date_to: string;
};

export const EMPTY_FILTERS: LogFilters = {
	severity: '',
	category: '',
	event: '',
	date_from: '',
	date_to: '',
};

export const CATEGORY_LABELS: Record< string, string > = {
	authentication: __( 'Authentication', 'melipayamak-otp' ),
	delivery: __( 'Delivery', 'melipayamak-otp' ),
	identity: __( 'Identity', 'melipayamak-otp' ),
	migration: __( 'Migration', 'melipayamak-otp' ),
};

export const EVENT_LABELS: Record< string, string > = {
	'authentication.request_blocked': __(
		'Authentication request blocked',
		'melipayamak-otp'
	),
	'authentication.delivery_failed': __(
		'OTP delivery failed',
		'melipayamak-otp'
	),
	'authentication.verification_failed': __(
		'Verification failed',
		'melipayamak-otp'
	),
	'authentication.succeeded': __(
		'Authentication succeeded',
		'melipayamak-otp'
	),
	'authentication.registration_succeeded': __(
		'Registration succeeded',
		'melipayamak-otp'
	),
	'authentication.delivery_metadata_failed': __(
		'Delivery metadata could not be saved',
		'melipayamak-otp'
	),
	'phone_identity.conflict': __(
		'Phone identity conflict',
		'melipayamak-otp'
	),
	'phone_migration.conflict': __(
		'Phone migration conflict',
		'melipayamak-otp'
	),
	'phone_migration.batch_completed': __(
		'Phone migration batch completed',
		'melipayamak-otp'
	),
};

export const COMPONENT_LABELS: Record< string, string > = {
	otp: __( 'OTP', 'melipayamak-otp' ),
	password: __( 'Password', 'melipayamak-otp' ),
	authentication: __( 'Authentication', 'melipayamak-otp' ),
	registration: __( 'Registration', 'melipayamak-otp' ),
	migration: __( 'Migration', 'melipayamak-otp' ),
};

export const STATUS_LABELS: Record< string, string > = {
	finalizing: __( 'Finalizing', 'melipayamak-otp' ),
	needs_review: __( 'Needs review', 'melipayamak-otp' ),
	completed: __( 'Completed', 'melipayamak-otp' ),
};

export const REASON_LABELS: Record< string, string > = {
	invalid_request: __( 'Invalid request', 'melipayamak-otp' ),
	mode_disabled: __( 'Authentication mode disabled', 'melipayamak-otp' ),
	rate_limited: __( 'Rate limited', 'melipayamak-otp' ),
	challenge_unavailable: __( 'Challenge unavailable', 'melipayamak-otp' ),
	delivery_indeterminate: __(
		'Delivery outcome could not be determined',
		'melipayamak-otp'
	),
	delivery_rejected: __(
		'Provider rejected the delivery request',
		'melipayamak-otp'
	),
	invalid_code: __( 'Invalid verification code', 'melipayamak-otp' ),
	mode_or_input_invalid: __(
		'Authentication mode or input invalid',
		'melipayamak-otp'
	),
	invalid_credentials: __( 'Invalid credentials', 'melipayamak-otp' ),
	verified_identity: __( 'Verified identity', 'melipayamak-otp' ),
	verified_phone: __( 'Verified phone', 'melipayamak-otp' ),
	identity_claim_conflict: __( 'Identity claim conflict', 'melipayamak-otp' ),
	duplicate_phone: __( 'Duplicate phone candidate', 'melipayamak-otp' ),
	identity_conflict: __( 'Identity conflict', 'melipayamak-otp' ),
	receipt_persistence_failed: __(
		'Provider receipt could not be saved',
		'melipayamak-otp'
	),
};

export function getSeverityLabel( severity: LogRecord[ 'severity' ] ): string {
	if ( severity === 'info' ) {
		return __( 'Info', 'melipayamak-otp' );
	}
	if ( severity === 'warning' ) {
		return __( 'Warning', 'melipayamak-otp' );
	}
	return __( 'Error', 'melipayamak-otp' );
}

export function getLogSummary( record: LogRecord ): string {
	const parts: string[] = [];
	if ( record.reason && REASON_LABELS[ record.reason ] ) {
		parts.push( REASON_LABELS[ record.reason ] );
	}
	if ( record.status_label ) {
		parts.push(
			STATUS_LABELS[ record.status_label ] || record.status_label
		);
	}
	if ( record.status_code !== null ) {
		parts.push(
			__( 'Status code', 'melipayamak-otp' ) +
				': ' +
				String( record.status_code )
		);
	}
	if ( record.count !== null ) {
		parts.push(
			__( 'Count', 'melipayamak-otp' ) + ': ' + String( record.count )
		);
	}
	return parts.length
		? parts.join( ' · ' )
		: __( 'No additional safe context', 'melipayamak-otp' );
}

export function formatLogDate(
	value: string,
	timezone = 'UTC',
	locale?: string
): string {
	const utcValue = value.includes( 'T' )
		? value
		: `${ value.replace( ' ', 'T' ) }Z`;
	const date = new Date( utcValue );

	if ( Number.isNaN( date.getTime() ) ) {
		return value;
	}

	const dateLocale = locale?.replaceAll( '_', '-' );
	const formatOptions: Intl.DateTimeFormatOptions = {
		dateStyle: 'medium',
		timeStyle: 'short',
	};
	const offset = timezone.match( /^([+-])(\d{2}):(\d{2})$/ );

	if ( offset ) {
		const minutes =
			( Number( offset[ 2 ] ) * 60 + Number( offset[ 3 ] ) ) *
			( offset[ 1 ] === '-' ? -1 : 1 );
		const shiftedDate = new Date( date.getTime() + minutes * 60 * 1000 );

		return new Intl.DateTimeFormat( dateLocale, {
			...formatOptions,
			timeZone: 'UTC',
		} ).format( shiftedDate );
	}

	try {
		return new Intl.DateTimeFormat( dateLocale, {
			...formatOptions,
			timeZone: timezone || 'UTC',
		} ).format( date );
	} catch {
		return new Intl.DateTimeFormat( dateLocale, {
			...formatOptions,
			timeZone: 'UTC',
		} ).format( date );
	}
}

/**
 * Converts a user-entered Jalali date to the Gregorian ISO date expected by
 * the logs REST API. Intl's Persian calendar keeps leap-year rules aligned
 * with the browser's ICU data without shipping a second calendar library.
 *
 * Accepted input: YYYY/MM/DD, YYYY-MM-DD, or YYYY.MM.DD. Persian and
 * Arabic-Indic digits are normalized before parsing.
 *
 * @param value User-entered Jalali date string.
 */
export function jalaliDateToIso( value: string ): string | null {
	const normalized = value
		.replace( /[۰-۹]/g, ( digit ) =>
			String( digit.charCodeAt( 0 ) - 1776 )
		)
		.replace( /[٠-٩]/g, ( digit ) =>
			String( digit.charCodeAt( 0 ) - 1632 )
		)
		.trim();
	const match = normalized.match( /^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})$/ );
	if ( ! match ) {
		return null;
	}

	const target = {
		year: Number( match[ 1 ] ),
		month: Number( match[ 2 ] ),
		day: Number( match[ 3 ] ),
	};
	if (
		target.year < 1200 ||
		target.year > 1600 ||
		target.month < 1 ||
		target.month > 12 ||
		target.day < 1 ||
		target.day > 31
	) {
		return null;
	}

	const formatter = new Intl.DateTimeFormat( 'en-US-u-ca-persian-nu-latn', {
		calendar: 'persian',
		numberingSystem: 'latn',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		timeZone: 'UTC',
	} );

	// Farvardin 1 always falls in late March in Gregorian year Jalali + 621.
	// Find the year boundary, then apply the Jalali month's day offset.
	let newYear: Date | null = null;
	for ( let dayOffset = 18; dayOffset <= 26; dayOffset++ ) {
		const candidate = new Date(
			Date.UTC( target.year + 621, 2, dayOffset )
		);
		const parts = formatter.formatToParts( candidate );
		const actual = Object.fromEntries(
			parts
				.filter( ( part ) =>
					[ 'year', 'month', 'day' ].includes( part.type )
				)
				.map( ( part ) => [ part.type, Number( part.value ) ] )
		) as { year?: number; month?: number; day?: number };

		if (
			actual.year === target.year &&
			actual.month === 1 &&
			actual.day === 1
		) {
			newYear = candidate;
			break;
		}
	}

	if ( ! newYear ) {
		return null;
	}

	const monthOffset =
		target.month <= 6
			? ( target.month - 1 ) * 31
			: 186 + ( target.month - 7 ) * 30;
	const result = new Date(
		newYear.getTime() + ( monthOffset + target.day - 1 ) * 86400000
	);
	const resultParts = formatter.formatToParts( result );
	const actual = Object.fromEntries(
		resultParts
			.filter( ( part ) =>
				[ 'year', 'month', 'day' ].includes( part.type )
			)
			.map( ( part ) => [ part.type, Number( part.value ) ] )
	) as { year?: number; month?: number; day?: number };

	if (
		actual.year !== target.year ||
		actual.month !== target.month ||
		actual.day !== target.day
	) {
		return null;
	}
	return result.toISOString().slice( 0, 10 );
}

export function isValidDateRange( filters: LogFilters ): boolean {
	if ( ! filters.date_from && ! filters.date_to ) {
		return true;
	}
	if ( ! filters.date_from || ! filters.date_to ) {
		return false;
	}
	const from = Date.parse( filters.date_from + 'T00:00:00Z' );
	const to = Date.parse( filters.date_to + 'T00:00:00Z' );
	return (
		Number.isFinite( from ) &&
		Number.isFinite( to ) &&
		from <= to &&
		( to - from ) / 86400000 <= 31
	);
}

export const DEFAULT_LOG_PAGE_SIZE = 20;

export function buildLogsUrl(
	baseUrl: string,
	filters: LogFilters,
	cursor: number | null,
	pageSize = DEFAULT_LOG_PAGE_SIZE
): string {
	const url = new URL( baseUrl, window.location.origin );
	url.searchParams.set( 'page_size', String( pageSize ) );
	if ( filters.severity ) {
		url.searchParams.set( 'severity', filters.severity );
	}
	if ( filters.category ) {
		url.searchParams.set( 'category', filters.category );
	}
	if ( filters.event ) {
		url.searchParams.set( 'event', filters.event );
	}
	if ( filters.date_from && filters.date_to ) {
		url.searchParams.set( 'date_from', filters.date_from );
		url.searchParams.set( 'date_to', filters.date_to );
	}
	if ( cursor !== null ) {
		url.searchParams.set( 'before_id', String( cursor ) );
	}
	return url.toString();
}

export function getSafeErrorMessage( error: unknown ): string {
	if ( ! ( error instanceof Error ) ) {
		return getRequestError( 500 );
	}
	const knownMessages = [
		getRequestError( 401 ),
		getRequestError( 403 ),
		getRequestError( 500 ),
		__( 'The server returned an invalid log response.', 'melipayamak-otp' ),
		__(
			'Operational logs could not be cleared. Please try again.',
			'melipayamak-otp'
		),
	];
	return knownMessages.includes( error.message )
		? error.message
		: getRequestError( 500 );
}

export function getRequestError( status: number ): string {
	if ( status === 401 || status === 403 ) {
		return __(
			'Your administrator session or security nonce has expired. Refresh this page and try again.',
			'melipayamak-otp'
		);
	}
	return __(
		'Operational logs are temporarily unavailable. Please try again.',
		'melipayamak-otp'
	);
}

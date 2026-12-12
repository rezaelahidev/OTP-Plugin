/**
 * External dependencies.
 */
import { Button, Modal } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useEffect, useRef, useState } from '@wordpress/element';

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

type LogsResponse = {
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

const EMPTY_FILTERS: LogFilters = {
	severity: '',
	category: '',
	event: '',
	date_from: '',
	date_to: '',
};

const CATEGORY_LABELS: Record< string, string > = {
	authentication: __( 'Authentication', 'melipayamak-otp' ),
	delivery: __( 'Delivery', 'melipayamak-otp' ),
	identity: __( 'Identity', 'melipayamak-otp' ),
	migration: __( 'Migration', 'melipayamak-otp' ),
};

const EVENT_LABELS: Record< string, string > = {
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

const COMPONENT_LABELS: Record< string, string > = {
	otp: __( 'OTP', 'melipayamak-otp' ),
	password: __( 'Password', 'melipayamak-otp' ),
	authentication: __( 'Authentication', 'melipayamak-otp' ),
	registration: __( 'Registration', 'melipayamak-otp' ),
	migration: __( 'Migration', 'melipayamak-otp' ),
};

const STATUS_LABELS: Record< string, string > = {
	finalizing: __( 'Finalizing', 'melipayamak-otp' ),
	needs_review: __( 'Needs review', 'melipayamak-otp' ),
	completed: __( 'Completed', 'melipayamak-otp' ),
};

const REASON_LABELS: Record< string, string > = {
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

export function buildLogsUrl(
	baseUrl: string,
	filters: LogFilters,
	cursor: number | null
): string {
	const url = new URL( baseUrl, window.location.origin );
	url.searchParams.set( 'page_size', '25' );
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

function getSafeErrorMessage( error: unknown ): string {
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

function getRequestError( status: number ): string {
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

export function LogsPanel() {
	const bootstrap = window.melipayamakOtpAdmin?.bootstrap;
	const [ filters, setFilters ] = useState< LogFilters >( EMPTY_FILTERS );
	const [ appliedFilters, setAppliedFilters ] =
		useState< LogFilters >( EMPTY_FILTERS );
	const [ records, setRecords ] = useState< LogRecord[] >( [] );
	const [ hasMore, setHasMore ] = useState( false );
	const [ nextCursor, setNextCursor ] = useState< number | null >( null );
	const [ loading, setLoading ] = useState( true );
	const [ loadingMore, setLoadingMore ] = useState( false );
	const [ clearing, setClearing ] = useState( false );
	const [ error, setError ] = useState( '' );
	const [ success, setSuccess ] = useState( '' );
	const [ staleNotice, setStaleNotice ] = useState( '' );
	const [ filterError, setFilterError ] = useState( '' );
	const [ selectedRecord, setSelectedRecord ] = useState< LogRecord | null >(
		null
	);
	const [ clearDialogOpen, setClearDialogOpen ] = useState( false );
	const requestSequence = useRef( 0 );

	useEffect( () => {
		let active = true;
		const sequence = ++requestSequence.current;
		setLoading( true );
		setError( '' );
		setSuccess( '' );
		setStaleNotice( '' );
		setLoadingMore( false );
		setRecords( [] );
		setHasMore( false );
		setNextCursor( null );

		async function loadFirstPage() {
			if ( ! bootstrap?.logsUrl || ! bootstrap.nonce ) {
				setError(
					__(
						'The log service is unavailable. Refresh this page and try again.',
						'melipayamak-otp'
					)
				);
				setLoading( false );
				return;
			}
			try {
				const response = await fetch(
					buildLogsUrl( bootstrap.logsUrl, appliedFilters, null ),
					{
						method: 'GET',
						cache: 'no-store',
						credentials: 'same-origin',
						headers: { 'X-WP-Nonce': bootstrap.nonce },
					}
				);
				if ( ! response.ok ) {
					throw new Error( getRequestError( response.status ) );
				}
				const result = ( await response.json() ) as LogsResponse;
				if (
					! Array.isArray( result.items ) ||
					typeof result.has_more !== 'boolean'
				) {
					throw new Error(
						__(
							'The server returned an invalid log response.',
							'melipayamak-otp'
						)
					);
				}
				if ( active && requestSequence.current === sequence ) {
					setRecords( result.items );
					setHasMore( result.has_more );
					setNextCursor( result.next_cursor );
				}
			} catch ( requestError ) {
				if ( active && requestSequence.current === sequence ) {
					setError( getSafeErrorMessage( requestError ) );
				}
			} finally {
				if ( active && requestSequence.current === sequence ) {
					setLoading( false );
				}
			}
		}

		void loadFirstPage();
		return () => {
			active = false;
		};
	}, [ appliedFilters, bootstrap?.logsUrl, bootstrap?.nonce ] );

	function updateFilter( field: keyof LogFilters, value: string ) {
		setFilters( ( current ) => ( { ...current, [ field ]: value } ) );
	}

	function applyFilters() {
		if ( ! isValidDateRange( filters ) ) {
			setFilterError(
				__(
					'Choose both dates and ensure the range is no longer than 31 days.',
					'melipayamak-otp'
				)
			);
			return;
		}
		setFilterError( '' );
		setSuccess( '' );
		setStaleNotice( '' );
		setAppliedFilters( { ...filters } );
	}

	function resetFilters() {
		setFilters( EMPTY_FILTERS );
		setFilterError( '' );
		setSuccess( '' );
		setStaleNotice( '' );
		setAppliedFilters( EMPTY_FILTERS );
	}

	async function loadMore() {
		if (
			loadingMore ||
			! hasMore ||
			nextCursor === null ||
			! bootstrap?.logsUrl ||
			! bootstrap.nonce
		) {
			return;
		}
		const sequence = requestSequence.current;
		setLoadingMore( true );
		setError( '' );
		setStaleNotice( '' );
		try {
			const response = await fetch(
				buildLogsUrl( bootstrap.logsUrl, appliedFilters, nextCursor ),
				{
					method: 'GET',
					cache: 'no-store',
					credentials: 'same-origin',
					headers: { 'X-WP-Nonce': bootstrap.nonce },
				}
			);
			if ( ! response.ok ) {
				throw new Error( getRequestError( response.status ) );
			}
			const result = ( await response.json() ) as LogsResponse;
			if (
				! Array.isArray( result.items ) ||
				typeof result.has_more !== 'boolean'
			) {
				throw new Error(
					__(
						'The server returned an invalid log response.',
						'melipayamak-otp'
					)
				);
			}
			if ( requestSequence.current === sequence ) {
				setRecords( ( current ) => {
					const knownIds = new Set(
						current.map( ( record ) => record.id )
					);
					return [
						...current,
						...result.items.filter(
							( record ) => ! knownIds.has( record.id )
						),
					];
				} );
				setHasMore( result.has_more );
				setNextCursor( result.next_cursor );
			}
		} catch ( requestError ) {
			if ( requestSequence.current === sequence ) {
				setError( getSafeErrorMessage( requestError ) );
				if ( records.length > 0 ) {
					setStaleNotice(
						__(
							'Previously loaded records remain visible. Some older records may be missing until you retry.',
							'melipayamak-otp'
						)
					);
				}
			}
		} finally {
			if ( requestSequence.current === sequence ) {
				setLoadingMore( false );
			}
		}
	}

	async function clearAllLogs() {
		if ( clearing || ! bootstrap?.logsUrl || ! bootstrap.nonce ) {
			return;
		}
		setClearing( true );
		setError( '' );
		setStaleNotice( '' );
		try {
			const response = await fetch( bootstrap.logsUrl, {
				method: 'DELETE',
				cache: 'no-store',
				credentials: 'same-origin',
				headers: { 'X-WP-Nonce': bootstrap.nonce },
			} );
			if ( ! response.ok ) {
				throw new Error(
					response.status === 401 || response.status === 403
						? getRequestError( response.status )
						: __(
								'Operational logs could not be cleared. Please try again.',
								'melipayamak-otp'
						  )
				);
			}
			const result = ( await response.json() ) as {
				success?: boolean;
				cleared?: number;
			};
			if ( result.success !== true ) {
				throw new Error(
					__(
						'Operational logs could not be cleared. Please try again.',
						'melipayamak-otp'
					)
				);
			}
			requestSequence.current += 1;
			setRecords( [] );
			setHasMore( false );
			setNextCursor( null );
			setLoadingMore( false );
			setSuccess(
				__(
					'Operational logs were cleared successfully.',
					'melipayamak-otp'
				) +
					' ' +
					String( result.cleared ?? 0 )
			);
			setClearDialogOpen( false );
		} catch ( requestError ) {
			setError( getSafeErrorMessage( requestError ) );
		} finally {
			setClearing( false );
		}
	}

	function renderLogContent() {
		if ( loading ) {
			return (
				<p className="otp-app__logs-state" role="status">
					{ __( 'Loading operational logs…', 'melipayamak-otp' ) }
				</p>
			);
		}

		if ( records.length === 0 && ! error ) {
			const emptyMessage = Object.values( appliedFilters ).some( Boolean )
				? __(
						'No records match the selected filters. Adjust the filters and try again.',
						'melipayamak-otp'
				  )
				: __(
						'No operational events have been recorded yet. Enable privacy-safe operational logs to record future events.',
						'melipayamak-otp'
				  );

			return (
				<div className="otp-app__logs-empty" role="status">
					<h4>{ __( 'No log records found', 'melipayamak-otp' ) }</h4>
					<p>{ emptyMessage }</p>
				</div>
			);
		}

		if ( records.length > 0 ) {
			return (
				<>
					<div className="otp-app__logs-table-wrap">
						<table className="otp-app__logs-table">
							<thead>
								<tr>
									<th scope="col">
										{ __(
											'Date and time',
											'melipayamak-otp'
										) }
									</th>
									<th scope="col">
										{ __( 'Severity', 'melipayamak-otp' ) }
									</th>
									<th scope="col">
										{ __(
											'Category / event',
											'melipayamak-otp'
										) }
									</th>
									<th scope="col">
										{ __( 'Summary', 'melipayamak-otp' ) }
									</th>
									<th scope="col">
										<span className="screen-reader-text">
											{ __(
												'Actions',
												'melipayamak-otp'
											) }
										</span>
									</th>
								</tr>
							</thead>
							<tbody>
								{ records.map( ( record ) => (
									<tr key={ record.id }>
										<td
											data-label={ __(
												'Date and time',
												'melipayamak-otp'
											) }
										>
											{ formatLogDate(
												record.created_at
											) }
										</td>
										<td
											data-label={ __(
												'Severity',
												'melipayamak-otp'
											) }
										>
											<span
												className={ `otp-app__log-severity otp-app__log-severity--${ record.severity }` }
											>
												{ getSeverityLabel(
													record.severity
												) }
											</span>
										</td>
										<td
											data-label={ __(
												'Category / event',
												'melipayamak-otp'
											) }
										>
											<strong>
												{ CATEGORY_LABELS[
													record.category
												] || record.category }
											</strong>
											<span>
												{ EVENT_LABELS[
													record.event
												] || record.event }
											</span>
										</td>
										<td
											data-label={ __(
												'Summary',
												'melipayamak-otp'
											) }
										>
											{ getLogSummary( record ) }
										</td>
										<td className="otp-app__logs-row-action">
											<Button
												variant="tertiary"
												onClick={ () =>
													setSelectedRecord( record )
												}
											>
												{ __(
													'View details',
													'melipayamak-otp'
												) }
											</Button>
										</td>
									</tr>
								) ) }
							</tbody>
						</table>
					</div>
					<div className="otp-app__logs-pagination">
						<p>
							{ __( 'Showing', 'melipayamak-otp' ) +
								' ' +
								String( records.length ) +
								' ' +
								__( 'records', 'melipayamak-otp' ) }
						</p>
						{ hasMore && (
							<Button
								variant="secondary"
								isBusy={ loadingMore }
								disabled={ loadingMore }
								onClick={ () => void loadMore() }
							>
								{ loadingMore
									? __( 'Loading…', 'melipayamak-otp' )
									: __( 'Load more', 'melipayamak-otp' ) }
							</Button>
						) }
					</div>
				</>
			);
		}

		return null;
	}

	return (
		<div className="otp-app__logs">
			<div className="otp-app__logs-toolbar">
				<div className="otp-app__logs-toolbar-copy">
					<h3>
						{ __( 'Operational log history', 'melipayamak-otp' ) }
					</h3>
					<p>
						{ __(
							'Review privacy-filtered events retained on this WordPress site. Records are stored locally and are never sent to a remote reporting service.',
							'melipayamak-otp'
						) }
					</p>
				</div>
				<Button
					variant="secondary"
					isDestructive
					disabled={ loading || loadingMore || clearing }
					onClick={ () => setClearDialogOpen( true ) }
				>
					{ __( 'Clear all logs', 'melipayamak-otp' ) }
				</Button>
			</div>

			{ success && (
				<div className="otp-app__success-notice" role="status">
					{ success }
				</div>
			) }
			{ staleNotice && (
				<div className="otp-app__notice" role="status">
					{ staleNotice }
				</div>
			) }

			<div
				className="otp-app__logs-filters"
				role="group"
				aria-label={ __( 'Log filters', 'melipayamak-otp' ) }
			>
				<label htmlFor="otp-logs-filter-severity">
					<span>{ __( 'Severity', 'melipayamak-otp' ) }</span>
					<select
						id="otp-logs-filter-severity"
						value={ filters.severity }
						onChange={ ( event ) =>
							updateFilter( 'severity', event.target.value )
						}
					>
						<option value="">
							{ __( 'All severities', 'melipayamak-otp' ) }
						</option>
						<option value="info">
							{ __( 'Info', 'melipayamak-otp' ) }
						</option>
						<option value="warning">
							{ __( 'Warning', 'melipayamak-otp' ) }
						</option>
						<option value="error">
							{ __( 'Error', 'melipayamak-otp' ) }
						</option>
					</select>
				</label>
				<label htmlFor="otp-logs-filter-category">
					<span>{ __( 'Category', 'melipayamak-otp' ) }</span>
					<select
						id="otp-logs-filter-category"
						value={ filters.category }
						onChange={ ( event ) =>
							updateFilter( 'category', event.target.value )
						}
					>
						<option value="">
							{ __( 'All categories', 'melipayamak-otp' ) }
						</option>
						{ Object.entries( CATEGORY_LABELS ).map(
							( [ value, label ] ) => (
								<option key={ value } value={ value }>
									{ label }
								</option>
							)
						) }
					</select>
				</label>
				<label htmlFor="otp-logs-filter-event">
					<span>{ __( 'Event', 'melipayamak-otp' ) }</span>
					<select
						id="otp-logs-filter-event"
						value={ filters.event }
						onChange={ ( event ) =>
							updateFilter( 'event', event.target.value )
						}
					>
						<option value="">
							{ __( 'All events', 'melipayamak-otp' ) }
						</option>
						{ Object.entries( EVENT_LABELS ).map(
							( [ value, label ] ) => (
								<option key={ value } value={ value }>
									{ label }
								</option>
							)
						) }
					</select>
				</label>
				<label htmlFor="otp-logs-filter-date-from">
					<span>{ __( 'From date (UTC)', 'melipayamak-otp' ) }</span>
					<input
						id="otp-logs-filter-date-from"
						type="date"
						value={ filters.date_from }
						max={ filters.date_to || undefined }
						onChange={ ( event ) =>
							updateFilter( 'date_from', event.target.value )
						}
					/>
				</label>
				<label htmlFor="otp-logs-filter-date-to">
					<span>{ __( 'To date (UTC)', 'melipayamak-otp' ) }</span>
					<input
						id="otp-logs-filter-date-to"
						type="date"
						value={ filters.date_to }
						min={ filters.date_from || undefined }
						onChange={ ( event ) =>
							updateFilter( 'date_to', event.target.value )
						}
					/>
				</label>
				<div className="otp-app__logs-filter-actions">
					<Button
						variant="primary"
						onClick={ applyFilters }
						disabled={ loading }
					>
						{ __( 'Apply filters', 'melipayamak-otp' ) }
					</Button>
					<Button
						variant="tertiary"
						onClick={ resetFilters }
						disabled={ loading }
					>
						{ __( 'Reset', 'melipayamak-otp' ) }
					</Button>
				</div>
				{ filterError && (
					<p className="otp-app__field-error" role="alert">
						{ filterError }
					</p>
				) }
			</div>

			{ error && (
				<div className="otp-app__error-notice" role="alert">
					<p>{ error }</p>
					<Button
						variant="secondary"
						onClick={ () =>
							setAppliedFilters( { ...appliedFilters } )
						}
					>
						{ __( 'Retry', 'melipayamak-otp' ) }
					</Button>
				</div>
			) }

			{ renderLogContent() }
			{ selectedRecord && (
				<Modal
					title={ __( 'Log record details', 'melipayamak-otp' ) }
					onRequestClose={ () => setSelectedRecord( null ) }
				>
					<dl className="otp-app__logs-details">
						<dt>{ __( 'Record ID', 'melipayamak-otp' ) }</dt>
						<dd>{ String( selectedRecord.id ) }</dd>
						<dt>{ __( 'Date and time', 'melipayamak-otp' ) }</dt>
						<dd>{ formatLogDate( selectedRecord.created_at ) }</dd>
						<dt>{ __( 'Severity', 'melipayamak-otp' ) }</dt>
						<dd>{ getSeverityLabel( selectedRecord.severity ) }</dd>
						<dt>{ __( 'Category', 'melipayamak-otp' ) }</dt>
						<dd>
							{ CATEGORY_LABELS[ selectedRecord.category ] ||
								selectedRecord.category }
						</dd>
						<dt>{ __( 'Event', 'melipayamak-otp' ) }</dt>
						<dd>
							{ EVENT_LABELS[ selectedRecord.event ] ||
								selectedRecord.event }
						</dd>
						{ selectedRecord.component && (
							<>
								<dt>
									{ __( 'Component', 'melipayamak-otp' ) }
								</dt>
								<dd>
									{ COMPONENT_LABELS[
										selectedRecord.component
									] || selectedRecord.component }
								</dd>
							</>
						) }
						{ selectedRecord.reason && (
							<>
								<dt>{ __( 'Reason', 'melipayamak-otp' ) }</dt>
								<dd>
									{ REASON_LABELS[ selectedRecord.reason ] ||
										selectedRecord.reason }
								</dd>
							</>
						) }
						{ selectedRecord.status_code !== null && (
							<>
								<dt>
									{ __( 'Status code', 'melipayamak-otp' ) }
								</dt>
								<dd>
									{ String( selectedRecord.status_code ) }
								</dd>
							</>
						) }
						{ selectedRecord.status_label && (
							<>
								<dt>{ __( 'Status', 'melipayamak-otp' ) }</dt>
								<dd>
									{ STATUS_LABELS[
										selectedRecord.status_label
									] || selectedRecord.status_label }
								</dd>
							</>
						) }
						{ selectedRecord.count !== null && (
							<>
								<dt>{ __( 'Count', 'melipayamak-otp' ) }</dt>
								<dd>{ String( selectedRecord.count ) }</dd>
							</>
						) }
						{ selectedRecord.batch !== null && (
							<>
								<dt>{ __( 'Batch', 'melipayamak-otp' ) }</dt>
								<dd>{ String( selectedRecord.batch ) }</dd>
							</>
						) }
					</dl>
				</Modal>
			) }

			{ clearDialogOpen && (
				<Modal
					title={ __(
						'Clear all operational logs?',
						'melipayamak-otp'
					) }
					onRequestClose={ () =>
						! clearing && setClearDialogOpen( false )
					}
				>
					<p>
						{ __(
							'This permanently clears all records that exist when the operation begins. It does not change the logging preference or stop future events from being recorded.',
							'melipayamak-otp'
						) }
					</p>
					<div className="otp-app__logs-dialog-actions">
						<Button
							variant="secondary"
							disabled={ clearing }
							onClick={ () => setClearDialogOpen( false ) }
						>
							{ __( 'Cancel', 'melipayamak-otp' ) }
						</Button>
						<Button
							variant="primary"
							isDestructive
							isBusy={ clearing }
							disabled={ clearing }
							onClick={ () => void clearAllLogs() }
						>
							{ clearing
								? __( 'Clearing…', 'melipayamak-otp' )
								: __( 'Confirm clear all', 'melipayamak-otp' ) }
						</Button>
					</div>
				</Modal>
			) }
		</div>
	);
}

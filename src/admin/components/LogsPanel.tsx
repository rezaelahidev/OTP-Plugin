/**
 * External dependencies.
 */
import { Button, Modal } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { useEffect, useRef, useState } from '@wordpress/element';

/**
 * Internal dependencies.
 */
import { JalaliDatePicker } from './JalaliDatePicker';
import { LogsTablerIcon } from './LogsTablerIcon';
import { SelectControl } from './SettingsControls';
import {
	buildLogsUrl,
	CATEGORY_LABELS,
	COMPONENT_LABELS,
	DEFAULT_LOG_PAGE_SIZE,
	EMPTY_FILTERS,
	EVENT_LABELS,
	formatLogDate,
	getLogSummary,
	getRequestError,
	REASON_LABELS,
	getSafeErrorMessage,
	getSeverityLabel,
	isValidDateRange,
	STATUS_LABELS,
	type LogFilters,
	type LogRecord,
	type LogsResponse,
} from './logsUtils';

export function LogsPanel() {
	const bootstrap = window.melipayamakOtpAdmin?.bootstrap;
	const usesJalaliCalendar = (
		bootstrap?.siteLocale ||
		bootstrap?.locale ||
		'en-US'
	)
		.toLowerCase()
		.startsWith( 'fa' );
	const [ filters, setFilters ] = useState< LogFilters >( EMPTY_FILTERS );
	const [ dateInputs, setDateInputs ] = useState( {
		date_from: '',
		date_to: '',
	} );
	const [ appliedFilters, setAppliedFilters ] =
		useState< LogFilters >( EMPTY_FILTERS );
	const [ pageSize, setPageSize ] = useState( DEFAULT_LOG_PAGE_SIZE );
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
	const [ filtersOpen, setFiltersOpen ] = useState( false );
	const activeFilterCount =
		Object.values( appliedFilters ).filter( Boolean ).length;
	const canResetFilters =
		activeFilterCount > 0 ||
		Object.values( { ...filters, ...dateInputs } ).some( Boolean );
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
					buildLogsUrl(
						bootstrap.logsUrl,
						appliedFilters,
						null,
						pageSize
					),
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
	}, [ appliedFilters, bootstrap?.logsUrl, bootstrap?.nonce, pageSize ] );

	function updateFilter( field: keyof LogFilters, value: string ) {
		setFilters( ( current ) => ( { ...current, [ field ]: value } ) );
	}

	function applyFilters(): boolean {
		const nextFilters = {
			...filters,
			date_from: dateInputs.date_from,
			date_to: dateInputs.date_to,
		};
		if ( ! isValidDateRange( nextFilters ) ) {
			setFilterError(
				__(
					'Choose both dates and ensure the range is no longer than 31 days.',
					'melipayamak-otp'
				)
			);
			return false;
		}

		setFilterError( '' );
		setSuccess( '' );
		setStaleNotice( '' );
		setFilters( nextFilters );
		setAppliedFilters( nextFilters );
		return true;
	}

	function resetFilters() {
		setFilters( EMPTY_FILTERS );
		setDateInputs( { date_from: '', date_to: '' } );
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
				buildLogsUrl(
					bootstrap.logsUrl,
					appliedFilters,
					nextCursor,
					pageSize
				),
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
												record.created_at,
												bootstrap?.timezone ?? 'UTC',
												bootstrap?.locale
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
												className="button otp-app__field-action"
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
								className="button otp-app__field-action otp-app__logs-load-more"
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
				<SelectControl
					id="otp-logs-page-size"
					disabled={ clearing }
					label={ __( 'Rows per page', 'melipayamak-otp' ) }
					value={ String( pageSize ) }
					options={ [ DEFAULT_LOG_PAGE_SIZE, 50, 100 ].map(
						( size ) => ( {
							value: String( size ),
							label: String( size ),
						} )
					) }
					onChange={ ( value ) => setPageSize( Number( value ) ) }
				/>
				<div className="otp-app__logs-toolbar-actions">
					<Button
						variant="secondary"
						className="button otp-app__field-action otp-app__logs-icon-button"
						onClick={ () => setFiltersOpen( true ) }
						aria-haspopup="dialog"
						aria-expanded={ filtersOpen }
					>
						<LogsTablerIcon name="adjustments-horizontal" />
						<span>{ __( 'Log filters', 'melipayamak-otp' ) }</span>
						{ activeFilterCount > 0 && (
							<span className="otp-app__logs-filter-count">
								{ String( activeFilterCount ) }
							</span>
						) }
					</Button>
					<Button
						variant="secondary"
						className="button otp-app__field-action otp-app__logs-icon-button"
						disabled={ ! canResetFilters || clearing }
						onClick={ resetFilters }
					>
						<LogsTablerIcon name="refresh" />
						<span>{ __( 'Reset', 'melipayamak-otp' ) }</span>
					</Button>
					<Button
						variant="secondary"
						isDestructive
						disabled={ loading || loadingMore || clearing }
						onClick={ () => setClearDialogOpen( true ) }
						className="button otp-app__button--danger otp-app__logs-icon-button"
					>
						<LogsTablerIcon name="trash" />
						<span>
							{ __( 'Clear all logs', 'melipayamak-otp' ) }
						</span>
					</Button>
				</div>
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

			{ filtersOpen && (
				<Modal
					title={ __( 'Log filters', 'melipayamak-otp' ) }
					onRequestClose={ () => setFiltersOpen( false ) }
					className="otp-app__logs-filter-modal"
				>
					<div
						className="otp-app__logs-filters"
						role="group"
						aria-label={ __( 'Log filters', 'melipayamak-otp' ) }
					>
						<div className="otp-app__logs-filter-fields">
							<div className="otp-app__logs-filter-selects">
								<SelectControl
									id="otp-logs-filter-severity"
									label={ __(
										'Severity',
										'melipayamak-otp'
									) }
									value={ filters.severity }
									options={ [
										{
											value: '',
											label: __(
												'All severities',
												'melipayamak-otp'
											),
										},
										{
											value: 'info',
											label: __(
												'Info',
												'melipayamak-otp'
											),
										},
										{
											value: 'warning',
											label: __(
												'Warning',
												'melipayamak-otp'
											),
										},
										{
											value: 'error',
											label: __(
												'Error',
												'melipayamak-otp'
											),
										},
									] }
									onChange={ ( value ) =>
										updateFilter( 'severity', value )
									}
								/>
								<SelectControl
									id="otp-logs-filter-category"
									label={ __(
										'Category',
										'melipayamak-otp'
									) }
									value={ filters.category }
									options={ [
										{
											value: '',
											label: __(
												'All categories',
												'melipayamak-otp'
											),
										},
										...Object.entries(
											CATEGORY_LABELS
										).map( ( [ value, label ] ) => ( {
											value,
											label,
										} ) ),
									] }
									onChange={ ( value ) =>
										updateFilter( 'category', value )
									}
								/>
								<SelectControl
									id="otp-logs-filter-event"
									label={ __( 'Event', 'melipayamak-otp' ) }
									value={ filters.event }
									options={ [
										{
											value: '',
											label: __(
												'All events',
												'melipayamak-otp'
											),
										},
										...Object.entries( EVENT_LABELS ).map(
											( [ value, label ] ) => ( {
												value,
												label,
											} )
										),
									] }
									onChange={ ( value ) =>
										updateFilter( 'event', value )
									}
								/>
							</div>
							<div className="otp-app__logs-filter-dates">
								{ usesJalaliCalendar ? (
									<JalaliDatePicker
										id="otp-logs-filter-date-from"
										label={ __(
											'From date (Jalali)',
											'melipayamak-otp'
										) }
										value={ dateInputs.date_from }
										fallbackValue={ dateInputs.date_to }
										onChange={ ( value ) =>
											setDateInputs( ( current ) => ( {
												...current,
												date_from: value,
											} ) )
										}
									/>
								) : (
									<label htmlFor="otp-logs-filter-date-from">
										<span>
											{ __(
												'From date (Gregorian)',
												'melipayamak-otp'
											) }
										</span>
										<input
											dir="ltr"
											id="otp-logs-filter-date-from"
											type="date"
											lang={
												bootstrap?.siteLocale || 'en-US'
											}
											value={ dateInputs.date_from }
											onChange={ ( event ) =>
												setDateInputs(
													( current ) => ( {
														...current,
														date_from:
															event.target.value,
													} )
												)
											}
										/>
									</label>
								) }
								{ usesJalaliCalendar ? (
									<JalaliDatePicker
										id="otp-logs-filter-date-to"
										label={ __(
											'To date (Jalali)',
											'melipayamak-otp'
										) }
										value={ dateInputs.date_to }
										fallbackValue={ dateInputs.date_from }
										onChange={ ( value ) =>
											setDateInputs( ( current ) => ( {
												...current,
												date_to: value,
											} ) )
										}
									/>
								) : (
									<label htmlFor="otp-logs-filter-date-to">
										<span>
											{ __(
												'To date (Gregorian)',
												'melipayamak-otp'
											) }
										</span>
										<input
											dir="ltr"
											id="otp-logs-filter-date-to"
											type="date"
											lang={
												bootstrap?.siteLocale || 'en-US'
											}
											value={ dateInputs.date_to }
											onChange={ ( event ) =>
												setDateInputs(
													( current ) => ( {
														...current,
														date_to:
															event.target.value,
													} )
												)
											}
										/>
									</label>
								) }
							</div>
							{ filterError && (
								<p
									className="otp-app__field-error"
									role="alert"
								>
									{ filterError }
								</p>
							) }
						</div>
						<div className="otp-app__logs-filter-actions">
							<Button
								variant="primary"
								className="button button-primary"
								onClick={ () => {
									if ( applyFilters() ) {
										setFiltersOpen( false );
									}
								} }
								disabled={ loading }
							>
								<LogsTablerIcon name="check" />
								<span>
									{ __( 'Apply filters', 'melipayamak-otp' ) }
								</span>
							</Button>
							<Button
								variant="tertiary"
								className="button otp-app__field-action"
								onClick={ resetFilters }
								disabled={ loading }
							>
								<LogsTablerIcon name="refresh" />
								<span>
									{ __( 'Reset', 'melipayamak-otp' ) }
								</span>
							</Button>
						</div>
					</div>
				</Modal>
			) }

			{ error && (
				<div className="otp-app__error-notice" role="alert">
					<p>{ error }</p>
					<Button
						variant="secondary"
						className="button otp-app__field-action"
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
					className="otp-app__logs-modal"
				>
					<dl className="otp-app__logs-details">
						<div className="otp-app__logs-detail">
							<dt>{ __( 'Record ID', 'melipayamak-otp' ) }</dt>
							<dd className="otp-app__logs-detail-value otp-app__logs-detail-value--mono">
								#{ String( selectedRecord.id ) }
							</dd>
						</div>
						<div className="otp-app__logs-detail">
							<dt>
								{ __( 'Date and time', 'melipayamak-otp' ) }
							</dt>
							<dd className="otp-app__logs-detail-value">
								{ formatLogDate(
									selectedRecord.created_at,
									bootstrap?.timezone ?? 'UTC',
									bootstrap?.locale
								) }
							</dd>
						</div>
						<div className="otp-app__logs-detail">
							<dt>{ __( 'Severity', 'melipayamak-otp' ) }</dt>
							<dd className="otp-app__logs-detail-value">
								<span
									className={ `otp-app__log-severity otp-app__log-severity--${ selectedRecord.severity }` }
								>
									{ getSeverityLabel(
										selectedRecord.severity
									) }
								</span>
							</dd>
						</div>
						<div className="otp-app__logs-detail">
							<dt>{ __( 'Category', 'melipayamak-otp' ) }</dt>
							<dd className="otp-app__logs-detail-value">
								{ CATEGORY_LABELS[ selectedRecord.category ] ||
									selectedRecord.category }
							</dd>
						</div>
						<div className="otp-app__logs-detail otp-app__logs-detail--wide">
							<dt>{ __( 'Event', 'melipayamak-otp' ) }</dt>
							<dd className="otp-app__logs-detail-value">
								{ EVENT_LABELS[ selectedRecord.event ] ||
									selectedRecord.event }
							</dd>
						</div>
						{ selectedRecord.component && (
							<div className="otp-app__logs-detail">
								<dt>
									{ __( 'Component', 'melipayamak-otp' ) }
								</dt>
								<dd className="otp-app__logs-detail-value">
									{ COMPONENT_LABELS[
										selectedRecord.component
									] || selectedRecord.component }
								</dd>
							</div>
						) }
						{ selectedRecord.reason && (
							<div className="otp-app__logs-detail otp-app__logs-detail--wide">
								<dt>{ __( 'Reason', 'melipayamak-otp' ) }</dt>
								<dd className="otp-app__logs-detail-value">
									{ REASON_LABELS[ selectedRecord.reason ] ||
										selectedRecord.reason }
								</dd>
							</div>
						) }
						{ selectedRecord.status_code !== null && (
							<div className="otp-app__logs-detail">
								<dt>
									{ __( 'Status code', 'melipayamak-otp' ) }
								</dt>
								<dd className="otp-app__logs-detail-value otp-app__logs-detail-value--mono">
									{ String( selectedRecord.status_code ) }
								</dd>
							</div>
						) }
						{ selectedRecord.status_label && (
							<div className="otp-app__logs-detail">
								<dt>{ __( 'Status', 'melipayamak-otp' ) }</dt>
								<dd className="otp-app__logs-detail-value">
									{ STATUS_LABELS[
										selectedRecord.status_label
									] || selectedRecord.status_label }
								</dd>
							</div>
						) }
						{ selectedRecord.count !== null && (
							<div className="otp-app__logs-detail">
								<dt>{ __( 'Count', 'melipayamak-otp' ) }</dt>
								<dd className="otp-app__logs-detail-value otp-app__logs-detail-value--mono">
									{ String( selectedRecord.count ) }
								</dd>
							</div>
						) }
						{ selectedRecord.batch !== null && (
							<div className="otp-app__logs-detail">
								<dt>{ __( 'Batch', 'melipayamak-otp' ) }</dt>
								<dd className="otp-app__logs-detail-value otp-app__logs-detail-value--mono">
									{ String( selectedRecord.batch ) }
								</dd>
							</div>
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
					className="otp-app__logs-modal"
				>
					<p>
						{ __(
							'This permanently clears all records that exist when the operation begins. It does not change the logging preference or stop future events from being recorded.',
							'melipayamak-otp'
						) }
					</p>
					<div className="otp-app__modal-actions">
						<Button
							variant="secondary"
							disabled={ clearing }
							className="button otp-app__button--neutral"
							onClick={ () => setClearDialogOpen( false ) }
						>
							{ __( 'Cancel', 'melipayamak-otp' ) }
						</Button>
						<Button
							variant="primary"
							isDestructive
							isBusy={ clearing }
							disabled={ clearing }
							className="button otp-app__button--danger"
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

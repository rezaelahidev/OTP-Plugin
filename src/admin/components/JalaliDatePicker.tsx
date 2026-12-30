/**
 * Jalali calendar date picker used when the WordPress site locale is Persian.
 */

import { __ } from '@wordpress/i18n';
import {
	createPortal,
	useEffect,
	useMemo,
	useRef,
	useState,
} from '@wordpress/element';

import { LogsTablerIcon } from './LogsTablerIcon';
import {
	formatJalaliDate,
	formatJalaliDay,
	getCurrentJalaliYear,
	getJalaliCalendarMonth,
	getJalaliCalendarMonthStart,
	getJalaliCalendarNavigation,
	getJalaliWeekdayLabels,
	getLocalTodayIso,
	shiftJalaliCalendarMonth,
} from './jalaliCalendar';

type JalaliDatePickerProps = {
	id: string;
	label: string;
	value: string;
	fallbackValue?: string;
	onChange: ( value: string ) => void;
};

/**
 * Renders an accessible Jalali calendar picker with Gregorian ISO values.
 *
 * @param {Object}   props               - Date picker identity, label, value, and change callback.
 * @param {string}   props.id            - Unique date-picker input ID.
 * @param {string}   props.label         - Accessible field label.
 * @param {string}   props.value         - Selected Gregorian ISO date.
 * @param {string}   props.fallbackValue - Optional date used to choose the initial calendar month.
 * @param {Function} props.onChange      - Called with the selected Gregorian ISO date.
 */
export function JalaliDatePicker( {
	id,
	label,
	value,
	fallbackValue = '',
	onChange,
}: JalaliDatePickerProps ) {
	const [ isOpen, setIsOpen ] = useState( false );
	const [ viewDate, setViewDate ] = useState( value || getLocalTodayIso() );
	// Keep the native select option order stable while the user changes years.
	// Re-centering this list after every selection can make the browser's open
	// select popup retain an old option index and appear to change the value.
	const [ yearOptions ] = useState(
		() => getJalaliCalendarNavigation( getLocalTodayIso() ).years
	);
	const pickerRef = useRef< HTMLDivElement >( null );
	const calendarRef = useRef< HTMLDivElement >( null );
	const triggerRef = useRef< HTMLButtonElement >( null );
	const previousMonthRef = useRef< HTMLButtonElement >( null );
	const [ calendarPosition, setCalendarPosition ] = useState( {
		top: 0,
		left: 0,
		width: 0,
	} );
	const calendar = useMemo(
		() => getJalaliCalendarMonth( viewDate ),
		[ viewDate ]
	);
	const navigation = useMemo(
		() => getJalaliCalendarNavigation( viewDate ),
		[ viewDate ]
	);
	const weekdays = useMemo( () => getJalaliWeekdayLabels(), [] );
	const isLastMonthOfCurrentYear =
		navigation.year >= getCurrentJalaliYear() && navigation.month === 12;

	useEffect( () => {
		if ( ! isOpen ) {
			return;
		}

		previousMonthRef.current?.focus( { preventScroll: true } );
		const updatePosition = () => {
			const trigger = triggerRef.current?.getBoundingClientRect();
			if ( ! trigger ) {
				return;
			}
			const width = Math.min(
				Math.max( trigger.width, 290 ),
				window.innerWidth - 16
			);
			const height =
				calendarRef.current?.getBoundingClientRect().height ?? 340;
			const top =
				trigger.bottom + height + 8 <= window.innerHeight
					? trigger.bottom + 8
					: Math.max( 8, trigger.top - height - 8 );
			const position = {
				top,
				left: Math.max(
					8,
					Math.min(
						trigger.right - width,
						window.innerWidth - width - 8
					)
				),
				width,
			};
			setCalendarPosition( ( current ) =>
				current.top === position.top &&
				current.left === position.left &&
				current.width === position.width
					? current
					: position
			);
		};
		updatePosition();

		const picker = calendarRef.current;
		const handleKeyDown = ( event: KeyboardEvent ) => {
			if (
				event.key === 'Escape' &&
				! event.defaultPrevented &&
				calendarRef.current
			) {
				// Let the first Escape dismiss the picker before the modal.
				event.preventDefault();
				event.stopImmediatePropagation();
				closeCalendar();
			}
		};
		// Let the click land before collapsing the calendar shifts nearby controls.
		const handleOutsideClick = ( event: MouseEvent ) => {
			if (
				event.target instanceof Node &&
				! pickerRef.current?.contains( event.target ) &&
				! picker?.contains( event.target )
			) {
				setIsOpen( false );
			}
		};

		document.addEventListener( 'keydown', handleKeyDown, true );
		document.addEventListener( 'click', handleOutsideClick, true );
		document.addEventListener( 'scroll', updatePosition, true );
		window.addEventListener( 'resize', updatePosition );

		return () => {
			document.removeEventListener( 'keydown', handleKeyDown, true );
			document.removeEventListener( 'click', handleOutsideClick, true );
			document.removeEventListener( 'scroll', updatePosition, true );
			window.removeEventListener( 'resize', updatePosition );
		};
	}, [ isOpen ] );

	function toggleCalendar() {
		if ( ! isOpen ) {
			setViewDate( value || fallbackValue || getLocalTodayIso() );
		}
		setIsOpen( ( current ) => ! current );
	}

	function closeCalendar() {
		setIsOpen( false );
		triggerRef.current?.focus( { preventScroll: true } );
	}

	function changeMonth( month: number ) {
		setViewDate( getJalaliCalendarMonthStart( navigation.year, month ) );
	}

	function changeYear( year: number ) {
		setViewDate( getJalaliCalendarMonthStart( year, navigation.month ) );
	}

	return (
		<div
			ref={ pickerRef }
			className="otp-app__jalali-date-picker"
			dir="rtl"
		>
			<label htmlFor={ id }>{ label }</label>
			<button
				ref={ triggerRef }
				id={ id }
				type="button"
				className="otp-app__jalali-date-trigger"
				aria-haspopup="dialog"
				aria-expanded={ isOpen }
				aria-controls={ id + '-calendar' }
				aria-label={ label }
				onClick={ toggleCalendar }
			>
				<span>{ value ? formatJalaliDate( value ) : '—' }</span>
				<LogsTablerIcon name="calendar" />
			</button>
			{ isOpen &&
				createPortal(
					<div className="otp-app__logs-filter-modal">
						<div
							ref={ calendarRef }
							id={ id + '-calendar' }
							className="otp-app__jalali-calendar"
							dir="rtl"
							role="dialog"
							aria-label={ label }
							style={ { ...calendarPosition, direction: 'rtl' } }
						>
							<div
								className="otp-app__jalali-calendar-header"
								dir="rtl"
								style={ { direction: 'rtl' } }
							>
								<button
									type="button"
									ref={ previousMonthRef }
									aria-label={ __(
										'Previous month',
										'melipayamak-otp'
									) }
									onClick={ () =>
										setViewDate(
											shiftJalaliCalendarMonth(
												viewDate,
												-1
											)
										)
									}
								>
									<LogsTablerIcon name="chevron-right" />
								</button>
								<div className="otp-app__jalali-calendar-selectors">
									<label htmlFor={ id + '-month' }>
										<span className="screen-reader-text">
											{ __( 'Month', 'melipayamak-otp' ) }
										</span>
										<select
											id={ id + '-month' }
											aria-label={ __(
												'Month',
												'melipayamak-otp'
											) }
											value={ navigation.month }
											onChange={ ( event ) =>
												changeMonth(
													Number( event.target.value )
												)
											}
										>
											{ navigation.months.map(
												( month ) => (
													<option
														key={ month.value }
														value={ month.value }
													>
														{ month.label }
													</option>
												)
											) }
										</select>
									</label>
									<label htmlFor={ id + '-year' }>
										<span className="screen-reader-text">
											{ __( 'Year', 'melipayamak-otp' ) }
										</span>
										<select
											id={ id + '-year' }
											aria-label={ __(
												'Year',
												'melipayamak-otp'
											) }
											value={ navigation.year }
											onChange={ ( event ) =>
												changeYear(
													Number( event.target.value )
												)
											}
										>
											{ yearOptions.map( ( year ) => (
												<option
													key={ year }
													value={ year }
												>
													{ new Intl.NumberFormat(
														'fa-IR',
														{
															useGrouping: false,
														}
													).format( year ) }
												</option>
											) ) }
										</select>
									</label>
								</div>
								<button
									type="button"
									aria-label={ __(
										'Next month',
										'melipayamak-otp'
									) }
									disabled={ isLastMonthOfCurrentYear }
									onClick={ () =>
										setViewDate(
											shiftJalaliCalendarMonth(
												viewDate,
												1
											)
										)
									}
								>
									<LogsTablerIcon name="chevron-left" />
								</button>
							</div>
							<div
								className="otp-app__jalali-calendar-weekdays"
								dir="rtl"
								style={ { direction: 'rtl' } }
							>
								{ weekdays.map( ( weekday ) => (
									<span key={ weekday }>{ weekday }</span>
								) ) }
							</div>
							<div
								className="otp-app__jalali-calendar-days"
								dir="rtl"
								style={ { direction: 'rtl' } }
							>
								{ calendar.dates.map( ( date, index ) =>
									date ? (
										<button
											key={ date }
											type="button"
											className={
												value === date
													? 'otp-app__jalali-calendar-day is-selected'
													: 'otp-app__jalali-calendar-day'
											}
											data-date={ date }
											aria-label={ formatJalaliDate(
												date
											) }
											aria-pressed={ value === date }
											onClick={ () => {
												onChange( date );
												closeCalendar();
											} }
										>
											{ formatJalaliDay( date ) }
										</button>
									) : (
										<span
											key={ `empty-${ index }` }
											aria-hidden="true"
										/>
									)
								) }
							</div>
						</div>
					</div>,
					document.body
				) }
		</div>
	);
}

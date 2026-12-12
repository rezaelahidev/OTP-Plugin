/**
 * Jalali calendar date picker used when the WordPress site locale is Persian.
 */

import { __ } from '@wordpress/i18n';
import { useEffect, useRef, useState } from '@wordpress/element';
import {
	formatJalaliDate,
	formatJalaliDay,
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
	onChange: ( value: string ) => void;
};

/**
 * Renders an accessible Jalali calendar picker with Gregorian ISO values.
 *
 * @param {JalaliDatePickerProps}   props           - Date picker identity, label, value, and change callback.
 * @param {string}                  props.id        - Unique date-picker input ID.
 * @param {string}                  props.label     - Accessible field label.
 * @param {string}                  props.value     - Selected Gregorian ISO date.
 * @param {(value: string) => void} props.onChange  - Called with the selected Gregorian ISO date.
 */
export function JalaliDatePicker( {
	id,
	label,
	value,
	onChange,
}: JalaliDatePickerProps ) {
	const [ isOpen, setIsOpen ] = useState( false );
	const [ viewDate, setViewDate ] = useState( value || getLocalTodayIso() );
	// Keep the native select option order stable while the user changes years.
	// Re-centering this list after every selection can make the browser's open
	// select popup retain an old option index and appear to change the value.
	const [ yearOptions ] = useState(
		() => getJalaliCalendarNavigation( value || getLocalTodayIso() ).years
	);
	const triggerRef = useRef< HTMLButtonElement >( null );
	const previousMonthRef = useRef< HTMLButtonElement >( null );
	const calendar = getJalaliCalendarMonth( viewDate );
	const navigation = getJalaliCalendarNavigation( viewDate );
	const weekdays = getJalaliWeekdayLabels();

	useEffect( () => {
		if ( ! isOpen ) {
			return;
		}

		previousMonthRef.current?.focus();
		const handleKeyDown = ( event: KeyboardEvent ) => {
			if ( event.key === 'Escape' ) {
				setIsOpen( false );
				triggerRef.current?.focus();
			}
		};
		document.addEventListener( 'keydown', handleKeyDown );

		return () => document.removeEventListener( 'keydown', handleKeyDown );
	}, [ isOpen ] );

	function toggleCalendar() {
		if ( ! isOpen ) {
			setViewDate( value || getLocalTodayIso() );
		}
		setIsOpen( ( current ) => ! current );
	}

	function closeCalendar() {
		setIsOpen( false );
		triggerRef.current?.focus();
	}

	function changeMonth( month: number ) {
		setViewDate( getJalaliCalendarMonthStart( navigation.year, month ) );
	}

	function changeYear( year: number ) {
		setViewDate( getJalaliCalendarMonthStart( year, navigation.month ) );
	}

	return (
		<div className="otp-app__jalali-date-picker" dir="rtl">
			<label htmlFor={ id }>{ label }</label>
			<button
				ref={ triggerRef }
				id={ id }
				type="button"
				className="otp-app__jalali-date-trigger"
				aria-haspopup="dialog"
				aria-expanded={ isOpen }
				aria-label={ label }
				onClick={ toggleCalendar }
			>
				<span>{ value ? formatJalaliDate( value ) : '—' }</span>
				<span aria-hidden="true" className="otp-app__jalali-date-icon">
					▦
				</span>
			</button>
			{ isOpen && (
				<div
					className="otp-app__jalali-calendar"
					role="dialog"
					aria-label={ label }
				>
					<div className="otp-app__jalali-calendar-header">
						<button
							type="button"
							ref={ previousMonthRef }
							aria-label={ __(
								'Previous month',
								'melipayamak-otp'
							) }
							onClick={ () =>
								setViewDate(
									shiftJalaliCalendarMonth( viewDate, -1 )
								)
							}
						>
							‹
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
									{ navigation.months.map( ( month ) => (
										<option
											key={ month.value }
											value={ month.value }
										>
											{ month.label }
										</option>
									) ) }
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
										<option key={ year } value={ year }>
											{ new Intl.NumberFormat( 'fa-IR', {
												useGrouping: false,
											} ).format( year ) }
										</option>
									) ) }
								</select>
							</label>
						</div>
						<button
							type="button"
							aria-label={ __( 'Next month', 'melipayamak-otp' ) }
							onClick={ () =>
								setViewDate(
									shiftJalaliCalendarMonth( viewDate, 1 )
								)
							}
						>
							›
						</button>
					</div>
					<div className="otp-app__jalali-calendar-weekdays">
						{ weekdays.map( ( weekday ) => (
							<span key={ weekday }>{ weekday }</span>
						) ) }
					</div>
					<div className="otp-app__jalali-calendar-days">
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
									aria-label={ formatJalaliDate( date ) }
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
			) }
		</div>
	);
}

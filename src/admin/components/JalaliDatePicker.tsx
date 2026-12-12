/**
 * Jalali calendar date picker used when the WordPress site locale is Persian.
 */

import { __ } from '@wordpress/i18n';
import { useEffect, useRef, useState } from '@wordpress/element';
import {
	formatJalaliDate,
	formatJalaliDay,
	getJalaliCalendarMonth,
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
 * @param props Date picker identity, label, value, and change callback.
 */
export function JalaliDatePicker( {
	id,
	label,
	value,
	onChange,
}: JalaliDatePickerProps ) {
	const [ isOpen, setIsOpen ] = useState( false );
	const [ viewDate, setViewDate ] = useState(
		value || getLocalTodayIso()
	);
	const triggerRef = useRef< HTMLButtonElement >( null );
	const previousMonthRef = useRef< HTMLButtonElement >( null );
	const calendar = getJalaliCalendarMonth( viewDate );
	const weekdays = getJalaliWeekdayLabels();

	useEffect( () => {
		if ( isOpen ) {
			previousMonthRef.current?.focus();
		}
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
				onKeyDown={ ( event ) => {
					if ( event.key === 'Escape' && isOpen ) {
						closeCalendar();
					}
				} }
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
					onKeyDown={ ( event ) => {
						if ( event.key === 'Escape' ) {
							closeCalendar();
						}
					} }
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
						<strong>{ calendar.label }</strong>
						<button
							type="button"
							aria-label={ __(
								'Next month',
								'melipayamak-otp'
							) }
							onClick={ () =>
								setViewDate(
									shiftJalaliCalendarMonth( viewDate, 1 )
								)
							}
						>
							›
						</button>
					</div>
					<div
						className="otp-app__jalali-calendar-weekdays"
						aria-hidden="true"
					>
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

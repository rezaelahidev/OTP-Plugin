import {
	ColorPicker,
	Dropdown,
	RadioControl,
	RangeControl,
} from '@wordpress/components';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import type { ChangeEvent, ReactNode } from 'react';

type FieldProps = {
	id: string;
	label: string;
	flex?: boolean;
	description?: string;
	error?: string;
	children: ReactNode;
};

function descriptionId( id: string, description?: string, error?: string ) {
	const ids = [];
	if ( description ) {
		ids.push( `${ id }-description` );
	}
	if ( error ) {
		ids.push( `${ id }-error` );
	}
	return ids.length ? ids.join( ' ' ) : undefined;
}

export function SettingsField( {
	id,
	label,
	error,
	children,
	description,
	flex = false,
}: FieldProps ) {
	return (
		<div
			className={ flex ? `otp-app__field flex-field` : 'otp-app__field' }
		>
			<label
				className="otp-app__field-label"
				htmlFor={ id }
				id={ `${ id }-label` }
			>
				{ label }
			</label>
			{ description && (
				<p
					className="otp-app__field-description"
					id={ `${ id }-description` }
				>
					{ description }
				</p>
			) }
			{ children }
			{ error && (
				<p className="otp-app__field-error" id={ `${ id }-error` }>
					{ error }
				</p>
			) }
		</div>
	);
}

type TextControlProps = {
	id: string;
	label: string;
	value: string;
	onChange: ( value: string ) => void;
	description?: string;
	error?: string;
	type?: 'text' | 'email' | 'password' | 'tel' | 'url';
	autoComplete?: string;
	disabled?: boolean;
	maxLength?: number;
	maskedValue?: string;
};

export function TextControl( {
	id,
	label,
	value,
	onChange,
	description,
	error,
	type = 'text',
	autoComplete,
	disabled = false,
	maxLength,
	maskedValue,
}: TextControlProps ) {
	const [ editing, setEditing ] = useState( false );
	const showingMask = Boolean( maskedValue ) && ! editing && value === '';

	return (
		<SettingsField
			description={ description }
			error={ error }
			id={ id }
			label={ label }
		>
			<input
				aria-describedby={ descriptionId( id, description, error ) }
				aria-invalid={ error ? true : undefined }
				autoComplete={ autoComplete }
				className="otp-app__input"
				disabled={ disabled }
				id={ id }
				maxLength={ maxLength }
				onBlur={ () => setEditing( false ) }
				onChange={ ( event: ChangeEvent< HTMLInputElement > ) =>
					onChange( event.currentTarget.value )
				}
				onFocus={ () => setEditing( true ) }
				type={ showingMask ? 'text' : type }
				value={ showingMask ? maskedValue : value }
			/>
		</SettingsField>
	);
}

type ColorPickerControlProps = {
	id: string;
	label: string;
	value: string;
	onChange: ( value: string ) => void;
	error?: string;
};

const STYLE_COLOR_PALETTE = [
	{ name: __( 'Brand', 'melipayamak-otp' ), color: '#6ac847' },
	{ name: __( 'Brand dark', 'melipayamak-otp' ), color: '#5ebe56' },
	{ name: __( 'Brand light', 'melipayamak-otp' ), color: '#ecf7e8' },
	{ name: __( 'Orange', 'melipayamak-otp' ), color: '#ffb931' },
	{ name: __( 'Blue', 'melipayamak-otp' ), color: '#1f94ce' },
	{ name: __( 'Red', 'melipayamak-otp' ), color: '#ff5e5e' },
	{ name: __( 'White', 'melipayamak-otp' ), color: '#ffffff' },
	{ name: __( 'Neutral 50', 'melipayamak-otp' ), color: '#f7f9fc' },
	{ name: __( 'Neutral 200', 'melipayamak-otp' ), color: '#eaeff5' },
	{ name: __( 'Neutral 400', 'melipayamak-otp' ), color: '#949494' },
	{ name: __( 'Neutral 700', 'melipayamak-otp' ), color: '#5e6168' },
	{ name: __( 'Neutral 900', 'melipayamak-otp' ), color: '#474b53' },
];

/**
 * Color selector with a single popover layer; custom editing stays inline.
 *
 * @param {ColorPickerControlProps} root0          Field properties.
 * @param {string}                  root0.id       Control identifier.
 * @param {string}                  root0.label    Visible field label.
 * @param {string}                  root0.value    Selected color.
 * @param {(value: string) => void} root0.onChange Selection callback.
 * @param {string}                  [root0.error]  Optional validation message.
 */
export function ColorPickerControl( {
	id,
	label,
	value,
	onChange,
	error,
}: ColorPickerControlProps ) {
	const [ isOpen, setIsOpen ] = useState( false );
	const [ isCustomPickerOpen, setIsCustomPickerOpen ] = useState( false );
	const pickerId = `${ id }-picker`;

	const handleColorChange = ( color: string ) => {
		if ( /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test( color ) ) {
			onChange( color.toLowerCase() );
		}
	};

	const resetColor = () => {
		onChange( '' );
		setIsOpen( false );
		setIsCustomPickerOpen( false );
	};

	return (
		<SettingsField error={ error } id={ id } label={ label }>
			<div className="otp-app__color-control">
				<div className="otp-app__color-actions">
					<Dropdown
						className="otp-app__color-dropdown"
						contentClassName="otp-app__color-popover-content"
						onToggle={ ( nextOpen ) => {
							setIsOpen( nextOpen );
							if ( ! nextOpen ) {
								setIsCustomPickerOpen( false );
							}
						} }
						open={ isOpen }
						popoverProps={ {
							className: 'otp-app__color-popover',
							placement: 'top-start',
							noArrow: true,
						} }
						renderContent={ () => (
							<div
								aria-label={ __(
									'Available colors',
									'melipayamak-otp'
								) }
								className="otp-app__color-picker"
								id={ pickerId }
								role="region"
							>
								<p className="otp-app__color-picker-title">
									{ __(
										'Available colors',
										'melipayamak-otp'
									) }
								</p>
								<div className="otp-app__color-swatches">
									{ STYLE_COLOR_PALETTE.map( ( item ) => (
										<button
											aria-label={ item.name }
											aria-pressed={
												value.toLowerCase() ===
												item.color
											}
											className="otp-app__color-option"
											key={ item.color }
											onClick={ () => {
												onChange( item.color );
												setIsOpen( false );
											} }
											style={ {
												backgroundColor: item.color,
											} }
											title={ item.name }
											type="button"
										/>
									) ) }
								</div>
								<div className="otp-app__color-custom">
									<button
										aria-expanded={ isCustomPickerOpen }
										className="otp-app__color-custom-toggle"
										onClick={ () =>
											setIsCustomPickerOpen(
												! isCustomPickerOpen
											)
										}
										type="button"
									>
										{ __(
											'Custom color',
											'melipayamak-otp'
										) }
									</button>
									{ isCustomPickerOpen && (
										<div className="otp-app__color-custom-editor">
											<ColorPicker
												color={ value || '#000000' }
												enableAlpha={ false }
												onChange={ handleColorChange }
											/>
										</div>
									) }
								</div>
							</div>
						) }
						renderToggle={ ( {
							isOpen: dropdownIsOpen,
							onToggle,
						} ) => (
							<button
								aria-controls={ pickerId }
								aria-describedby={
									error ? `${ id }-error` : undefined
								}
								aria-expanded={ dropdownIsOpen }
								aria-haspopup="dialog"
								className="otp-app__color-trigger"
								id={ id }
								onClick={ onToggle }
								type="button"
							>
								<span
									aria-hidden="true"
									className={ `otp-app__color-swatch ${
										value
											? ''
											: 'otp-app__color-swatch--inherited'
									}` }
									style={
										value
											? { backgroundColor: value }
											: undefined
									}
								/>
								<span className="otp-app__color-value">
									{ value || '—' }
								</span>
							</button>
						) }
					/>
					{ value && (
						<button
							className="otp-app__color-reset"
							onClick={ resetColor }
							type="button"
						>
							{ __( 'Reset', 'melipayamak-otp' ) }
						</button>
					) }
				</div>
			</div>
		</SettingsField>
	);
}

type NumberControlProps = {
	id: string;
	label: string;
	value: number;
	onChange: ( value: number ) => void;
	min: number;
	max: number;
	unit?: string;
	error?: string;
	description?: string;
	rangeMin?: number;
	rangeMax?: number;
	rangeStep?: number;
	specialValue?: number;
	specialLabel?: string;
};

export function NumberControl( {
	id,
	label,
	value,
	onChange,
	min,
	max,
	unit,
	error,
	description,
	rangeMin,
	rangeMax,
	rangeStep = 1,
	specialValue,
	specialLabel,
}: NumberControlProps ) {
	const hasRange = rangeMin !== undefined && rangeMax !== undefined;
	const isSpecialValue = specialValue !== undefined && value === specialValue;

	return (
		<SettingsField
			description={
				hasRange && ! isSpecialValue ? undefined : description
			}
			error={ hasRange && ! isSpecialValue ? undefined : error }
			id={ id }
			label={ label }
		>
			{ hasRange ? (
				<div
					aria-invalid={ error ? true : undefined }
					className={ `otp-app__number-control otp-app__number-control--range ${
						error ? 'otp-app__number-control--invalid' : ''
					}` }
					id={ id }
				>
					{ specialValue !== undefined && specialLabel && (
						<button
							aria-pressed={ isSpecialValue }
							className="otp-app__number-special"
							onClick={ () =>
								onChange(
									isSpecialValue ? rangeMin : specialValue
								)
							}
							type="button"
						>
							{ specialLabel }
						</button>
					) }
					{ ! isSpecialValue && (
						<div className="otp-app__number-range">
							<RangeControl
								aria-invalid={ error ? true : undefined }
								aria-labelledby={ `${ id }-label` }
								color="var(--mp-brand-500)"
								help={ error || description }
								hideLabelFromVision
								id={ `${ id }-range` }
								label={ label }
								max={ rangeMax }
								min={ rangeMin }
								onChange={ ( nextValue ) => {
									if (
										typeof nextValue === 'number' &&
										Number.isFinite( nextValue )
									) {
										onChange( nextValue );
									}
								} }
								step={ rangeStep }
								value={ value }
							/>
							{ unit && (
								<span className="otp-app__input-unit">
									{ unit }
								</span>
							) }
						</div>
					) }
				</div>
			) : (
				<div className="otp-app__number-control">
					<input
						aria-describedby={ descriptionId(
							id,
							description,
							error
						) }
						aria-invalid={ error ? true : undefined }
						className="otp-app__input"
						id={ id }
						max={ max }
						min={ min }
						onChange={ ( event: ChangeEvent< HTMLInputElement > ) =>
							onChange(
								event.currentTarget.value === ''
									? 0
									: Number( event.currentTarget.value )
							)
						}
						type="number"
						value={ value }
					/>
					{ unit && (
						<span className="otp-app__input-unit">{ unit }</span>
					) }
				</div>
			) }
		</SettingsField>
	);
}

type RadioChoiceOption = {
	value: string;
	label: string;
};

export function RadioChoiceControl( {
	id,
	label,
	value,
	options,
	onChange,
	description,
	error,
}: {
	id: string;
	label: string;
	value: string;
	options: RadioChoiceOption[];
	onChange: ( value: string ) => void;
	description?: string;
	error?: string;
} ) {
	return (
		<div
			aria-invalid={ error ? true : undefined }
			className={ `otp-app__radio-control ${
				error ? 'otp-app__radio-control--invalid' : ''
			}` }
			id={ id }
		>
			<RadioControl
				aria-invalid={ error ? true : undefined }
				help={ error || description }
				label={ label }
				onChange={ onChange }
				options={ options }
				selected={ value }
			/>
		</div>
	);
}

type SelectOption = {
	value: string;
	label: string;
};

type SelectControlProps = {
	id: string;
	label: string;
	value: string;
	flex?: boolean;
	error?: string;
	disabled?: boolean;
	description?: string;
	options: SelectOption[];
	onChange: ( value: string ) => void;
};

export function SelectControl( {
	id,
	label,
	value,
	error,
	options,
	onChange,
	description,
	flex = false,
	disabled = false,
}: SelectControlProps ) {
	const fieldRef = useRef< HTMLDivElement >( null );
	const selectRef = useRef< HTMLSelectElement >( null );
	const [ isFocused, setIsFocused ] = useState( false );

	useEffect( () => {
		if ( ! isFocused ) {
			return;
		}

		const handleOutsidePointerDown = ( event: PointerEvent ) => {
			if (
				event.target instanceof Node &&
				! fieldRef.current?.contains( event.target )
			) {
				selectRef.current?.blur();
			}
		};

		document.addEventListener(
			'pointerdown',
			handleOutsidePointerDown,
			true
		);
		return () =>
			document.removeEventListener(
				'pointerdown',
				handleOutsidePointerDown,
				true
			);
	}, [ isFocused ] );

	return (
		<div ref={ fieldRef }>
			<SettingsField
				flex={ flex }
				description={ description }
				error={ error }
				id={ id }
				label={ label }
			>
				<select
					ref={ selectRef }
					aria-describedby={ descriptionId( id, description, error ) }
					aria-invalid={ error ? true : undefined }
					className="otp-app__select"
					disabled={ disabled }
					id={ id }
					onBlur={ () => setIsFocused( false ) }
					onChange={ ( event: ChangeEvent< HTMLSelectElement > ) =>
						onChange( event.currentTarget.value )
					}
					onFocus={ () => setIsFocused( true ) }
					value={ value }
				>
					{ options.map( ( option ) => (
						<option key={ option.value } value={ option.value }>
							{ option.label }
						</option>
					) ) }
				</select>
			</SettingsField>
		</div>
	);
}

type ToggleControlProps = {
	id: string;
	label: string;
	checked: boolean;
	onChange: ( checked: boolean ) => void;
	description?: string;
	disabled?: boolean;
};

export function ToggleControl( {
	id,
	label,
	checked,
	onChange,
	description,
	disabled = false,
}: ToggleControlProps ) {
	const onChangeToggle = ( event: ChangeEvent< HTMLInputElement > ) =>
		onChange( event.currentTarget.checked );

	return (
		<div className="otp-app__toggle-row">
			<div className="otp-app__toggle-copy">
				<label
					aria-disabled={ disabled }
					className="otp-app__toggle-label"
					htmlFor={ id }
				>
					{ label }
				</label>
				{ description && (
					<p
						className="otp-app__field-description"
						id={ `${ id }-description` }
					>
						{ description }
					</p>
				) }
			</div>
			<span className="otp-app__switch">
				<input
					aria-describedby={
						description ? `${ id }-description` : undefined
					}
					checked={ checked }
					disabled={ disabled }
					id={ id }
					onChange={ onChangeToggle }
					type="checkbox"
				/>
				<span className="otp-app__switch-track" aria-hidden="true" />
			</span>
		</div>
	);
}

export function SettingsCard( {
	children,
	title = '',
	comingSoon,
	wide = false,
	className = '',
}: {
	title?: string;
	children: ReactNode;
	comingSoon?: string;
	wide?: boolean;
	className?: string;
} ) {
	const isComingSoon = Boolean( comingSoon );

	return (
		<section
			aria-label={ title ?? '' }
			className={ `otp-app__card ${ wide ? 'otp-app__card--wide' : '' } ${
				isComingSoon ? 'otp-app__card--coming-soon' : ''
			} ${ className }` }
		>
			<header className="otp-app__card-header">
				{ title && <h3 className="otp-app__card-title">{ title }</h3> }
			</header>
			<div
				aria-hidden={ isComingSoon ? true : undefined }
				className="otp-app__card-body"
				ref={ ( element ) => {
					if ( element ) {
						element.inert = isComingSoon;
					}
				} }
			>
				{ children }
			</div>
			{ isComingSoon && (
				<div
					aria-live="polite"
					className="otp-app__card-overlay"
					role="status"
				>
					<span className="otp-app__card-overlay-label">
						{ comingSoon }
					</span>
				</div>
			) }
		</section>
	);
}

type RepeatableFieldsetProps = {
	title: ReactNode;
	children: ReactNode;
};

/**
 * Shared semantic wrapper for repeatable settings editors.
 *
 * @param props Component properties.
 */
export function RepeatableFieldset( props: RepeatableFieldsetProps ) {
	const { title, children } = props;

	return (
		<fieldset className="otp-app__repeatable">
			<legend>{ title }</legend>
			{ children }
		</fieldset>
	);
}

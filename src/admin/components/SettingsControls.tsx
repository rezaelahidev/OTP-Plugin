import { ColorPicker } from '@wordpress/components';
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
			<label className="otp-app__field-label" htmlFor={ id }>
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
}: TextControlProps ) {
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
				onChange={ ( event: ChangeEvent< HTMLInputElement > ) =>
					onChange( event.currentTarget.value )
				}
				type={ type }
				value={ value }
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

/**
 * Accessible color control that keeps the empty value as template inheritance.
 *
 * The picker is mounted only when opened, so its default color is never saved
 * unless the user actively chooses a color.
 */
export function ColorPickerControl( {
	id,
	label,
	value,
	onChange,
	error,
}: ColorPickerControlProps ) {
	const [ isOpen, setIsOpen ] = useState( false );
	const pickerId = `${ id }-picker`;

	const handleColorChange = ( color: string ) => {
		if ( /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test( color ) ) {
			onChange( color.toLowerCase() );
		}
	};

	const resetColor = () => {
		onChange( '' );
		setIsOpen( false );
	};

	return (
		<SettingsField error={ error } id={ id } label={ label }>
			<div className="otp-app__color-control">
				<div className="otp-app__color-actions">
					<button
						aria-controls={ pickerId }
						aria-describedby={ error ? `${ id }-error` : undefined }
						aria-expanded={ isOpen }
						aria-invalid={ error ? true : undefined }
						className="otp-app__color-trigger"
						id={ id }
						onClick={ () => setIsOpen( ! isOpen ) }
						type="button"
					>
						<span
							aria-hidden="true"
							className={ `otp-app__color-swatch ${ value ? '' : 'otp-app__color-swatch--inherited' }` }
							style={ value ? { backgroundColor: value } : undefined }
						/>
						<span className="otp-app__color-value">
							{ value || '—' }
						</span>
					</button>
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
				<div
					aria-label={ label }
					className="otp-app__color-picker"
					hidden={ ! isOpen }
					id={ pickerId }
					role="region"
				>
					{ isOpen && (
						<ColorPicker
							color={ value || undefined }
							copyFormat="hex"
							defaultValue="#000000"
							enableAlpha={ false }
							onChange={ handleColorChange }
						/>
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
}: NumberControlProps ) {
	return (
		<SettingsField
			description={ description }
			error={ error }
			id={ id }
			label={ label }
		>
			<div className="otp-app__number-control">
				<input
					aria-describedby={ descriptionId( id, description, error ) }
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
		</SettingsField>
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
			aria-disabled={ isComingSoon ? true : undefined }
			aria-label={ title ?? '' }
			className={ `otp-app__card ${
				wide ? 'otp-app__card--wide' : ''
			} ${ isComingSoon ? 'otp-app__card--coming-soon' : '' } ${ className }` }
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

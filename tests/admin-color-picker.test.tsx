jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

jest.mock( '@wordpress/components', () => {
	const React = require( 'react' );

	return {
		ColorPicker: jest.fn( () => null ),
		Dropdown: jest.fn(
			( {
				contentClassName,
				open,
				onToggle,
				renderContent,
				renderToggle,
			}: {
				contentClassName?: string;
				open: boolean;
				onToggle: ( nextOpen: boolean ) => void;
				renderContent: ( props: {
					isOpen: boolean;
					onToggle: () => void;
					onClose: () => void;
				} ) => ReactNode;
				renderToggle: ( props: {
					isOpen: boolean;
					onToggle: () => void;
					onClose: () => void;
				} ) => ReactNode;
			} ) => {
				const props = {
					isOpen: open,
					onToggle: () => onToggle( ! open ),
					onClose: () => onToggle( false ),
				};

				return React.createElement(
					'div',
					{ className: 'otp-app__color-dropdown' },
					renderToggle( props ),
					open
						? React.createElement(
								'div',
								{ className: contentClassName },
								renderContent( props )
							)
						: null
				);
			}
		),
	};
} );

import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ColorPicker, Dropdown } from '@wordpress/components';
import { ColorPickerControl } from '../src/admin/components/SettingsControls';

const mockedColorPicker = jest.mocked( ColorPicker );
const mockedDropdown = jest.mocked( Dropdown );

let previousActEnvironment: boolean | undefined;

beforeAll( () => {
	const environment = globalThis as typeof globalThis & {
		IS_REACT_ACT_ENVIRONMENT?: boolean;
	};
	previousActEnvironment = environment.IS_REACT_ACT_ENVIRONMENT;
	environment.IS_REACT_ACT_ENVIRONMENT = true;
} );

afterAll( () => {
	const environment = globalThis as typeof globalThis & {
		IS_REACT_ACT_ENVIRONMENT?: boolean;
	};
	if ( previousActEnvironment === undefined ) {
		delete environment.IS_REACT_ACT_ENVIRONMENT;
	} else {
		environment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
	}
} );

describe( 'ColorPickerControl', () => {
	let container: HTMLDivElement;
	let root: ReturnType< typeof createRoot >;

	function renderControl(
		value = '',
		onChange = jest.fn(),
		error?: string
	) {
		act( () => {
			root.render(
				<ColorPickerControl
					error={ error }
						id="test-color"
						label="Background color"
						onChange={ onChange }
						value={ value }
				/>
			);
		} );

		return {
			onChange,
			trigger: container.querySelector(
				'button#test-color'
			)!,
		};
	}

	beforeEach( () => {
		container = document.createElement( 'div' );
		document.body.appendChild( container );
		root = createRoot( container );
		mockedColorPicker.mockClear();
		mockedDropdown.mockClear();
	} );

	afterEach( () => {
		act( () => root.unmount() );
		container.remove();
	} );

	it( 'keeps an empty color inherited until the picker emits a selected color', () => {
		const { trigger, onChange } = renderControl();

		expect( trigger.textContent ).toContain( '—' );
		expect( trigger.getAttribute( 'aria-expanded' ) ).toBe( 'false' );
		expect( mockedColorPicker ).not.toHaveBeenCalled();
		expect( onChange ).not.toHaveBeenCalled();

		act( () => trigger.click() );

		expect( trigger.getAttribute( 'aria-expanded' ) ).toBe( 'true' );
		expect( mockedColorPicker ).not.toHaveBeenCalled();
		const dropdownProps = mockedDropdown.mock.calls[ 0 ][ 0 ];
		expect( dropdownProps.popoverProps ).toMatchObject( {
			className: 'otp-app__color-popover',
			placement: 'bottom-start',
			noArrow: true,
		} );
		expect( dropdownProps.contentClassName ).toBe(
			'otp-app__color-popover-content'
		);
		expect( container.querySelectorAll( '.otp-app__color-option' ) ).toHaveLength( 12 );
		expect( mockedColorPicker ).not.toHaveBeenCalled();
		expect(
			container.querySelector( '.otp-app__color-picker-title' )?.textContent
		).toBe( 'Available colors' );
		expect( onChange ).not.toHaveBeenCalled();

		const customToggle = container.querySelector( '.otp-app__color-custom-toggle' ) as HTMLButtonElement;
		act( () => customToggle.click() );
		const pickerProps = mockedColorPicker.mock.calls[ 0 ][ 0 ];
		expect( pickerProps.color ).toBe( '#000000' );
		expect( pickerProps.enableAlpha ).toBe( false );
		act( () => pickerProps.onChange?.( '#ABCDEF' ) );

		expect( onChange ).toHaveBeenCalledTimes( 1 );
		expect( onChange ).toHaveBeenCalledWith( '#abcdef' );
	} );

	it( 'passes an explicit saved color to the picker and can reset it to inheritance', () => {
		const { trigger, onChange } = renderControl( '#123456' );

		act( () => trigger.click() );

		const customToggle = container.querySelector( '.otp-app__color-custom-toggle' ) as HTMLButtonElement;
		act( () => customToggle.click() );
		const pickerProps = mockedColorPicker.mock.calls[ 0 ][ 0 ];
		expect( pickerProps.color ).toBe( '#123456' );

		const resetButton = container.querySelector(
			'.otp-app__color-reset'
		) as HTMLButtonElement;
		expect( resetButton.textContent ).toBe( 'Reset' );

		act( () => resetButton.click() );

		expect( onChange ).toHaveBeenCalledTimes( 1 );
		expect( onChange ).toHaveBeenCalledWith( '' );
		expect( trigger.getAttribute( 'aria-expanded' ) ).toBe( 'false' );
	} );

	it( 'associates the color trigger with its validation error', () => {
		const { trigger } = renderControl( '', jest.fn(), 'Invalid color.' );

		expect( trigger.getAttribute( 'aria-invalid' ) ).toBe( 'true' );
		expect( trigger.getAttribute( 'aria-describedby' ) ).toBe(
			'test-color-error'
		);
		expect(
			container.querySelector( '#test-color-error' )?.textContent
		).toBe( 'Invalid color.' );
	} );

	it( 'ignores color formats outside the existing hexadecimal contract', () => {
		const { trigger, onChange } = renderControl();

		act( () => trigger.click() );
		const customToggle = container.querySelector( '.otp-app__color-custom-toggle' ) as HTMLButtonElement;
		act( () => customToggle.click() );
		const pickerProps = mockedColorPicker.mock.calls[ 0 ][ 0 ];

		act( () => pickerProps.onChange?.( 'rgba(0, 0, 0, 0.5)' ) );

		expect( onChange ).not.toHaveBeenCalled();
	} );
} );

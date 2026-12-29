jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

jest.mock( '@wordpress/components', () => ( {
	ColorPicker: jest.fn( () => null ),
	RangeControl: jest.fn( () => null ),
	RadioControl: jest.fn( () => null ),
} ) );

import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RadioControl, RangeControl } from '@wordpress/components';
import {
	NumberControl,
	RadioChoiceControl,
} from '../src/admin/components/SettingsControls';

const mockedRangeControl = jest.mocked( RangeControl );
const mockedRadioControl = jest.mocked( RadioControl );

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

describe( 'Styles layout and typography controls', () => {
	let container: HTMLDivElement;
	let root: ReturnType< typeof createRoot >;

	beforeEach( () => {
		container = document.createElement( 'div' );
		document.body.appendChild( container );
		root = createRoot( container );
		mockedRangeControl.mockClear();
		mockedRadioControl.mockClear();
	} );

	afterEach( () => {
		act( () => root.unmount() );
		container.remove();
	} );

	it( 'uses the documented range bounds and keeps exact numeric entry', () => {
		const onChange = jest.fn();
		act( () => {
			root.render(
				<NumberControl
					id="style-spacing"
					label="Field spacing"
					value={ 16 }
					min={ 8 }
					max={ 48 }
					rangeMin={ 8 }
					rangeMax={ 48 }
					unit="px"
					onChange={ onChange }
				/>
			);
		} );

		expect( mockedRangeControl ).toHaveBeenCalledTimes( 1 );
		const props = mockedRangeControl.mock.calls[ 0 ][ 0 ];
		expect( props.min ).toBe( 8 );
		expect( props.max ).toBe( 48 );
		expect( props.step ).toBe( 1 );
		expect( props.value ).toBe( 16 );
		expect( props.hideLabelFromVision ).toBe( true );
		expect( props.color ).toBe( 'var(--mp-brand-500)' );

		act( () => props.onChange?.( 24 ) );
		expect( onChange ).toHaveBeenCalledWith( 24 );
		act( () => props.onChange?.( undefined ) );
		expect( onChange ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'preserves the template-inherited sentinel until the user enables a custom value', () => {
		function StatefulControl() {
			const [ value, setValue ] = useState( -1 );
			return (
				<NumberControl
					id="style-border-radius"
					label="Border radius"
					value={ value }
					min={ -1 }
					max={ 40 }
					rangeMin={ 0 }
					rangeMax={ 40 }
					specialValue={ -1 }
					specialLabel="Use template default radius"
					unit="px"
					onChange={ setValue }
				/>
			);
		}

		act( () => root.render( <StatefulControl /> ) );
		expect( mockedRangeControl ).not.toHaveBeenCalled();
		const specialButton = container.querySelector(
			'#style-border-radius .otp-app__number-special'
		) as HTMLButtonElement;
		expect( specialButton.getAttribute( 'aria-pressed' ) ).toBe( 'true' );

		act( () => specialButton.click() );
		expect( mockedRangeControl ).toHaveBeenCalledTimes( 1 );
		expect( mockedRangeControl.mock.calls[ 0 ][ 0 ].min ).toBe( 0 );
		expect( mockedRangeControl.mock.calls[ 0 ][ 0 ].max ).toBe( 40 );
		expect( mockedRangeControl.mock.calls[ 0 ][ 0 ].value ).toBe( 0 );
	} );

	it( 'preserves template width as a distinct value outside the slider range', () => {
		act( () => {
			root.render(
				<NumberControl
					id="style-content-width"
					label="Form width"
					value={ 0 }
					min={ 0 }
					max={ 1000 }
					rangeMin={ 280 }
					rangeMax={ 1000 }
					specialValue={ 0 }
					specialLabel="Use template width"
					unit="px"
					onChange={ jest.fn() }
				/>
			);
		} );

		expect( mockedRangeControl ).not.toHaveBeenCalled();
		expect(
			container.querySelector( '#style-content-width' )?.textContent
		).toBe( 'Use template width' );
	} );

	it( 'renders alignment as an accessible single-choice radio group', () => {
		const onChange = jest.fn();
		act( () => {
			root.render(
				<RadioChoiceControl
					id="style-alignment"
					label="Form alignment"
					value="center"
					options={ [
						{ value: 'left', label: 'Left' },
						{ value: 'center', label: 'Center' },
						{ value: 'right', label: 'Right' },
					] }
					onChange={ onChange }
				/>
			);
		} );

		expect( mockedRadioControl ).toHaveBeenCalledTimes( 1 );
		const props = mockedRadioControl.mock.calls[ 0 ][ 0 ];
		expect( props.label ).toBe( 'Form alignment' );
		expect( props.selected ).toBe( 'center' );
		expect( props.options ).toHaveLength( 3 );
		expect( props.hideLabelFromVision ).toBeUndefined();
		act( () => props.onChange( 'left' ) );
		expect( onChange ).toHaveBeenCalledWith( 'left' );
	} );
} );

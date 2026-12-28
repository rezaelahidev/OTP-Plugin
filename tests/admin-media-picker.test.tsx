jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MediaPickerControl } from '../src/admin/components/MediaPickerControl';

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

type MockMediaFrame = {
	on: jest.Mock;
	state: jest.Mock;
	open: jest.Mock;
};

type MockWordPressWindow = Window & {
	wp?: {
		media: jest.Mock;
	};
};

describe( 'MediaPickerControl', () => {
	let container: HTMLDivElement;
	let root: ReturnType< typeof createRoot >;
	let previousMedia: MockWordPressWindow[ 'wp' ];

	beforeEach( () => {
		container = document.createElement( 'div' );
		document.body.appendChild( container );
		root = createRoot( container );
		previousMedia = ( window as MockWordPressWindow ).wp;
	} );

	afterEach( () => {
		act( () => root.unmount() );
		container.remove();
		if ( previousMedia ) {
			( window as MockWordPressWindow ).wp = previousMedia;
		} else {
			delete ( window as MockWordPressWindow ).wp;
		}
	} );

	function renderControl( attachmentId: number, onChange = jest.fn() ) {
		act( () => {
			root.render(
				<MediaPickerControl
					attachmentId={ attachmentId }
					description="Choose a local image."
					id="test-logo"
					label="Default logo image"
					onChange={ onChange }
				/>
			);
		} );
		return onChange;
	}

	function installMediaFrame( selectedId: unknown ) {
		let selectCallback: (() => void) | undefined;
		const selectedItem = {
			toJSON: () => ( { id: selectedId } ),
		};
		const frame: MockMediaFrame = {
			on: jest.fn( ( event: string, callback: () => void ) => {
				if ( event === 'select' ) selectCallback = callback;
			} ),
			state: jest.fn( () => ( {
				get: () => ( {
					first: () => selectedItem,
				} ),
			} ) ),
			open: jest.fn(),
		};
		const media = jest.fn( () => frame );
		( window as MockWordPressWindow ).wp = { media };
		return {
			frame,
			media,
			select: () => selectCallback?.(),
		};
	}

	it( 'opens the image-only Media Library and accepts a valid selected attachment', () => {
		const onChange = renderControl( 0 );
		const { frame, media, select } = installMediaFrame( 42 );

		act( () => {
			container.querySelector( 'button' )?.click();
		} );

		expect( media ).toHaveBeenCalledWith( {
			title: 'Select a logo',
			button: { text: 'Use this image' },
			library: { type: 'image' },
			multiple: false,
		} );
		expect( frame.open ).toHaveBeenCalledTimes( 1 );
		act( () => select() );
		expect( onChange ).toHaveBeenCalledWith( 42 );
	} );

	it( 'supports changing and removing an existing image', () => {
		const onChange = renderControl( 42 );
		expect(
			container.querySelector( '[role="status"]' )?.textContent
		).toContain( '#42' );
		const changeButton = container.querySelector( 'button' );
		expect( changeButton?.textContent ).toBe( 'Change image' );

		const { select } = installMediaFrame( 84 );
		act( () => changeButton?.click() );
		act( () => select() );
		expect( onChange ).toHaveBeenCalledWith( 84 );

		renderControl( 84, onChange );
		const removeButton = Array.from(
			container.querySelectorAll( 'button' )
		).find( ( button ) => button.textContent === 'Remove image' );
		expect( removeButton ).toBeDefined();
		act( () => removeButton?.click() );
		expect( onChange ).toHaveBeenLastCalledWith( 0 );
	} );

	it.each( [ 0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, '42', null ] )(
		'rejects invalid selected attachment identifiers (%s)',
		( selectedId ) => {
			const onChange = renderControl( 0 );
			const { select } = installMediaFrame( selectedId );
			act( () => container.querySelector( 'button' )?.click() );
			act( () => select() );
			expect( onChange ).not.toHaveBeenCalled();
		}
	);
} );

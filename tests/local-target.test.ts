import { isLocalNetworkAddress } from './e2e/local-target';

describe( 'isLocalNetworkAddress', () => {
	it.each( [
		'127.0.0.1',
		'10.0.0.1',
		'172.16.0.1',
		'172.31.255.255',
		'192.168.1.1',
		'::1',
		'fc00::1',
		'fd12:3456::1',
	] )( 'allows local address %s', ( address ) => {
		expect( isLocalNetworkAddress( address ) ).toBe( true );
	} );

	it.each( [
		'8.8.8.8',
		'169.254.169.254',
		'172.32.0.1',
		'192.167.1.1',
		'2001:4860:4860::8888',
		'fe80::1',
	] )( 'rejects non-private address %s', ( address ) => {
		expect( isLocalNetworkAddress( address ) ).toBe( false );
	} );
} );

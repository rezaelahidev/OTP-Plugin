import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export function isLocalNetworkAddress( address: string ): boolean {
	if ( isIP( address ) === 4 ) {
		const [ first, second ] = address.split( '.' ).map( Number );

		return (
			first === 10 ||
			first === 127 ||
			( first === 172 && second >= 16 && second <= 31 ) ||
			( first === 192 && second === 168 )
		);
	}

	if ( isIP( address ) === 6 ) {
		const normalizedAddress = address.toLowerCase();

		return (
			normalizedAddress === '::1' || /^(fc|fd)/.test( normalizedAddress )
		);
	}

	return false;
}

export function getLocalBaseUrl(): URL {
	const baseUrlValue = process.env.WP_BASE_URL;

	if ( ! baseUrlValue ) {
		throw new Error( 'Set WP_BASE_URL to the local WordPress site URL.' );
	}

	const baseUrl = new URL( baseUrlValue );
	const hostname = baseUrl.hostname.toLowerCase().replace( /^\[|\]$/g, '' );
	const isLocalHostname =
		hostname === 'localhost' ||
		hostname.endsWith( '.localhost' ) ||
		hostname.endsWith( '.local' ) ||
		hostname.endsWith( '.test' ) ||
		isIP( hostname ) !== 0;

	if ( ! [ 'http:', 'https:' ].includes( baseUrl.protocol ) ) {
		throw new Error( 'WP_BASE_URL must use HTTP or HTTPS.' );
	}

	if ( baseUrl.username || baseUrl.password ) {
		throw new Error( 'WP_BASE_URL must not include credentials.' );
	}

	if (
		! isLocalHostname ||
		( isIP( hostname ) && ! isLocalNetworkAddress( hostname ) )
	) {
		throw new Error(
			'WP_BASE_URL must use localhost, a .localhost/.local/.test hostname, or a private IP address.'
		);
	}

	baseUrl.pathname = `${ baseUrl.pathname.replace( /\/+$/, '' ) }/`;

	return baseUrl;
}

export async function assertLocalTargetResolvesLocally(
	baseUrl: URL
): Promise< void > {
	const hostname = baseUrl.hostname.replace( /^\[|\]$/g, '' );
	const addresses =
		isIP( hostname ) !== 0
			? [ hostname ]
			: ( await lookup( hostname, { all: true, verbatim: true } ) ).map(
					( result ) => result.address
			  );

	if (
		addresses.length === 0 ||
		addresses.some( ( address ) => ! isLocalNetworkAddress( address ) )
	) {
		throw new Error(
			'WP_BASE_URL must resolve only to loopback or private-network addresses.'
		);
	}
}

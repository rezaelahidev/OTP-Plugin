import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = process.cwd();
const read = ( file ) => readFileSync( path.join( root, file ), 'utf8' );
const fail = ( message ) => {
	throw new Error( 'Localization asset check failed: ' + message );
};

function decodePoString( value ) {
	try {
		return JSON.parse( value );
	} catch {
		fail( 'invalid PO string: ' + value );
	}
}

function parsePo( source ) {
	const catalog = new Map();
	let entry = {};
	let activeField = '';

	const flush = () => {
		if ( Object.hasOwn( entry, 'msgid' ) && entry.msgid !== '' ) {
			const key = entry.msgctxt
				? entry.msgctxt + '\u0004' + entry.msgid
				: entry.msgid;
			const translation =
				entry.msgstr ?? entry['msgstr[0]'] ?? '';
			catalog.set( key, translation );
		}
		entry = {};
		activeField = '';
	};

	for ( const line of source.split( /\r?\n/ ) ) {
		const field = line.match(
			/^(msgctxt|msgid_plural|msgid|msgstr(?:\[\d+\])?)\s+("(?:\\.|[^"])*")$/
		);
		if ( field ) {
			activeField = field[1];
			entry[ activeField ] = decodePoString( field[2] );
			continue;
		}
		const continuation = line.match( /^("(?:\\.|[^"])*")$/ );
		if ( continuation && activeField ) {
			entry[ activeField ] += decodePoString( continuation[1] );
			continue;
		}
		if ( line.trim() === '' ) {
			flush();
			continue;
		}
		if ( line.startsWith( '#' ) ) {
			continue;
		}
	}
	flush();
	return catalog;
}

const po = parsePo( read( 'languages/melipayamak-otp-fa_IR.po' ) );
if ( po.size < 300 ) {
	fail( 'expected a populated Persian catalog, found ' + po.size + ' messages' );
}

const scriptCatalogs = [
	{
		source: 'build/index.js',
		file: 'languages/melipayamak-otp-fa_IR-dfbff627e6c248bcb3b61d7d06da9ca9.json',
	},
	{
		source: 'blocks/authentication/index.js',
		file: 'languages/melipayamak-otp-fa_IR-2744b6d1d4a0c69910cecfbc87db95af.json',
	},
];

for ( const { source, file } of scriptCatalogs ) {
	read( source );
	const expectedHash = createHash( 'md5' ).update( source ).digest( 'hex' );
	const expectedFile = 'languages/melipayamak-otp-fa_IR-' + expectedHash + '.json';
	if ( file !== expectedFile ) {
		fail( 'unexpected script catalog filename for ' + source );
	}
	const data = JSON.parse( read( file ) );
	if (
		data.source !== source ||
		data.domain !== 'melipayamak-otp' ||
		data.locale_data?.messages?.['']?.lang !== 'fa_IR'
	) {
		fail( 'invalid metadata in ' + file );
	}
	const messages = data.locale_data.messages;
	for ( const [ key, translations ] of Object.entries( messages ) ) {
		if ( key === '' ) {
			continue;
		}
		if (
			! Array.isArray( translations ) ||
			translations.length === 0 ||
			translations.some( ( translation ) => typeof translation !== 'string' || translation.trim() === '' )
		) {
			fail( 'empty or malformed translation for "' + key + '" in ' + file );
		}
		const canonical = po.get( key );
		if ( canonical === undefined || canonical !== translations[0] ) {
			fail( 'script translation differs from canonical PO entry "' + key + '" in ' + file );
		}
	}
}


const generatedDirectory = mkdtempSync( path.join( tmpdir(), 'melipayamak-otp-i18n-' ) );
try {
	const generated = spawnSync(
		'wp',
		[
			'i18n',
			'make-json',
			'languages/melipayamak-otp-fa_IR.po',
			generatedDirectory,
			'--domain=melipayamak-otp',
			'--no-purge',
		],
		{ cwd: root, encoding: 'utf8' }
	);
	if ( generated.status !== 0 ) {
		fail( 'WP-CLI could not regenerate script catalogs: ' + generated.stderr );
	}
	const generatedFiles = new Set( readdirSync( generatedDirectory ) );
	for ( const { file } of scriptCatalogs ) {
		const filename = path.basename( file );
		if ( ! generatedFiles.has( filename ) ) {
			fail( 'WP-CLI did not generate expected catalog ' + filename );
		}
		const committed = JSON.parse( read( file ) );
		const fresh = JSON.parse(
			readFileSync( path.join( generatedDirectory, filename ), 'utf8' )
		);
		if (
			committed.source !== fresh.source ||
			committed.domain !== fresh.domain ||
			JSON.stringify( committed.locale_data?.messages ) !==
				JSON.stringify( fresh.locale_data?.messages )
		) {
			fail( 'committed script catalog is stale compared with WP-CLI output: ' + filename );
		}
	}
} finally {
	rmSync( generatedDirectory, { recursive: true, force: true } );
}

const frontendScript = read( 'assets/js/authentication-form.js' );
const renderer = read( 'includes/Frontend/AuthenticationFormRenderer.php' );
const usedKeys = new Set(
	[ ...frontendScript.matchAll( /\bt\(\s*'([^']+)'/g ) ].map(
		( match ) => match[1]
	)
);
const localizedMap = renderer.match(
	/'melipayamakOtpAuth'\s*,\s*array\(([^]*?)\)\s*\);/
);
if ( ! localizedMap ) {
	fail( 'could not locate the melipayamakOtpAuth localization map' );
}
const localizedEntries = [
	...localizedMap[1].matchAll(
		/'([a-z0-9_]+)'\s*=>\s*__\(\s*'((?:\\'|[^'])*)'/g
	),
];
const localizedKeys = new Set( localizedEntries.map( ( match ) => match[1] ) );
for ( const key of usedKeys ) {
	if ( ! localizedKeys.has( key ) ) {
		fail( 'frontend JavaScript key "' + key + '" has no PHP-localized value' );
	}
}
for ( const match of localizedEntries ) {
	const message = match[2].replace( /\\'/g, "'" );
	if ( ! po.has( message ) || ! po.get( message ) ) {
		fail( 'frontend message "' + message + '" is missing from the Persian PO catalog' );
	}
}

process.stdout.write(
	'Validated ' + po.size + ' Persian PO messages, ' + scriptCatalogs.length +
	' Jed script catalogs, and ' + usedKeys.size + ' frontend localization keys.\n'
);

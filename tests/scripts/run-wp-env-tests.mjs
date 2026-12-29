import { spawn } from 'node:child_process';
import { readFile, writeFile, unlink } from 'node:fs/promises';

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const pageSlug = 'otp-auth-e2e';
const landingPageSlug = 'otp-auth-landing-e2e';
const pageContent =
	'[melipayamak_otp_auth] ' +
	'[melipayamak_otp_auth template="snapp" content_width="620" accent_color="#1769aa"] ' +
	'[melipayamak_otp_auth template="occasion" registration_visibility="hide" logo_visibility="hide" copyright_visibility="show" copyright_text="Occasion E2E" background_color="#112233" text_color="#eeeeee" accent_color="#cc3344" border_color="#445566" border_radius="18" content_width="640" spacing="24" font_size="18" alignment="right"]';
const blockPageContent =
	'<!-- wp:melipayamak-otp/authentication {"content_width":640} /-->\n' +
	'<!-- wp:melipayamak-otp/authentication {"content_width":720} /-->';

function run( command, args, options = {} ) {
	const { capture = false, env = {} } = options;

	return new Promise( ( resolve, reject ) => {
		const child = spawn( command, args, {
			env: { ...process.env, ...env },
			stdio: capture ? [ 'inherit', 'pipe', 'inherit' ] : 'inherit',
			shell: process.platform === 'win32',
		} );
		let output = '';

		if ( capture ) {
			child.stdout.setEncoding( 'utf8' );
			child.stdout.on( 'data', ( chunk ) => {
				output += chunk;
				process.stdout.write( chunk );
			} );
		}

		child.on( 'error', reject );
		child.on( 'close', ( code ) => {
			if ( code === 0 ) {
				resolve( output );
				return;
			}

			reject(
				new Error(
					`${ command } ${ args.join( ' ' ) } exited with code ${ code ?? 'unknown' }.`
				)
			);
		} );
	} );
}

const wpEnv = ( args, options ) =>
	run( npmCommand, [ 'run', 'wp-env', '--', ...args ], options );

const baseUrl =
	process.env.WP_BASE_URL ??
	`http://localhost:${ process.env.WP_ENV_PORT ?? '8888' }`;

async function getPublishedPageId( slug ) {
	const output = await wpEnv(
		[
			'run',
			'cli',
			'wp',
			'post',
			'list',
			'--post_type=page',
			'--post_status=publish',
			`--name=${ slug }`,
			'--field=ID',
			'--format=ids',
		],
		{ capture: true }
	);
	const pageId = output
		.split( /\r?\n/ )
		.map( ( value ) => value.trim() )
		.find( ( value ) => /^\d+$/.test( value ) );

	return pageId ?? '';
}

let environmentMayBeRunning = false;
let fixtureId = '';
let blockFixtureId = '';
let landingFixtureId = '';
let logsSeeded = false;
let originalEnvFile = null;
let envFileExisted = false;
let envFilePrepared = false;
const envFileUrl = new URL( '../../.env', import.meta.url );

try {
	console.log( '\n[wp-env] Building plugin assets.' );
	await run( npmCommand, [ 'run', 'build' ] );

	console.log( '\n[wp-env] Enabling the experimental pattern editor for E2E coverage.' );
	try {
		originalEnvFile = await readFile( envFileUrl, 'utf8' );
		envFileExisted = true;
	} catch ( error ) {
		if ( error.code !== 'ENOENT' ) {
			throw error;
		}
	}
	const envLines = ( originalEnvFile ?? '' )
		.split( /\r?\n/ )
		.filter( ( line ) => ! line.startsWith( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES=' ) );
	envLines.push( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES=1' );
	await writeFile( envFileUrl, `${ envLines.filter( Boolean ).join( '\n' ) }\n`, 'utf8' );
	envFilePrepared = true;
	process.env.MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES = '1';

	console.log( '\n[wp-env] Starting the isolated WordPress environment.' );
	environmentMayBeRunning = true;
	await wpEnv( [ 'start' ] );

	console.log( '\n[wp-env] Creating the temporary frontend test page.' );
	await wpEnv( [
		'run',
		'cli',
		'wp',
		'post',
		'create',
		'--post_type=page',
		'--post_status=publish',
		`--post_name=${ pageSlug }`,
		'--post_title=OTP Authentication E2E',
		'--post_content=otp-auth-e2e-fixture',
	] );
	fixtureId = await getPublishedPageId( pageSlug );

	if ( ! /^\d+$/.test( fixtureId ) ) {
		throw new Error( `Could not determine the E2E fixture page ID for "${ pageSlug }".` );
	}

	const shellSafePageContent = pageContent.replaceAll( "'", "'\\''" );
	await wpEnv( [
		'run',
		'cli',
		'sh',
		'-lc',
		`wp post update ${ fixtureId } --post_content='${ shellSafePageContent }'`,
	] );

	console.log( '\n[wp-env] Creating the temporary block-editor test page.' );
	await wpEnv( [
		'run',
		'cli',
		'wp',
		'post',
		'create',
		'--post_type=page',
		'--post_status=publish',
		'--post_name=otp-auth-block-editor-e2e',
		'--post_title=OTP Authentication Block Editor E2E',
		'--post_content=otp-auth-block-editor-e2e-fixture',
	] );
	blockFixtureId = await getPublishedPageId( 'otp-auth-block-editor-e2e' );

	if ( ! /^\d+$/.test( blockFixtureId ) ) {
		throw new Error( 'Could not determine the block editor fixture page ID for "otp-auth-block-editor-e2e".' );
	}

	const shellSafeBlockPageContent = blockPageContent.replaceAll( "'", "'\\''" );
	await wpEnv( [
		'run',
		'cli',
		'sh',
		'-lc',
		`wp post update ${ blockFixtureId } --post_content='${ shellSafeBlockPageContent }'`,
	] );


	console.log( '\n[wp-env] Creating the temporary authentication landing-page test fixture.' );
	await wpEnv( [
		'run',
		'cli',
		'wp',
		'post',
		'create',
		'--post_type=page',
		'--post_status=publish',
		`--post_name=${ landingPageSlug }`,
		'--post_title=OTP Authentication Landing E2E',
		'--post_content=[melipayamak_otp_auth]',
	] );
	landingFixtureId = await getPublishedPageId( landingPageSlug );

	if ( ! /^\d+$/.test( landingFixtureId ) ) {
		throw new Error( `Could not determine the landing-page fixture ID for "${ landingPageSlug }".` );
	}

	await wpEnv( [
		'run',
		'cli',
		'wp',
		'post',
		'meta',
		'update',
		landingFixtureId,
		'_wp_page_template',
		'otp-plugin//melipayamak-otp-authentication-landing-page',
	] );
	await wpEnv( [
		'run',
		'cli',
		'wp',
		'eval',
		`$id = ${landingFixtureId}; $slug = get_page_template_slug( $id ); $template = function_exists( 'get_block_template' ) ? get_block_template( $slug, 'wp_template' ) : null; echo 'LANDING_TEMPLATE_DIAGNOSTIC=' . wp_json_encode( array( 'block_theme' => function_exists( 'wp_is_block_theme' ) && wp_is_block_theme(), 'slug' => $slug, 'found' => is_object( $template ), 'template_id' => is_object( $template ) ? $template->id : '', 'content_has_shell' => is_object( $template ) && false !== strpos( $template->content, 'mp-otp-authentication-page__main' ) ) ) . PHP_EOL;`,
	] );
	await wpEnv( [
		'run',
		'cli',
		'wp',
		'eval',
		"$settings = get_option( 'melipayamak_otp_settings', array() ); if ( ! is_array( $settings ) ) { $settings = array(); } if ( ! isset( $settings['styles'] ) || ! is_array( $settings['styles'] ) ) { $settings['styles'] = array(); } $settings['styles']['content_width'] = 720; update_option( 'melipayamak_otp_settings', $settings );",
	] );

	console.log( '\n[wp-env] Seeding a synthetic operational log record.' );
	await wpEnv( [
		'run',
		'cli',
		'wp',
		'eval',
		"$repository = new \\Melipayamak\\Otp\\Logging\\LoggingRepository(); $repository->insert( array( 'created_at' => gmdate( 'Y-m-d H:i:s' ), 'severity' => 'warning', 'category' => 'authentication', 'event' => 'authentication.verification_failed', 'component' => 'otp', 'reason' => 'invalid_code', 'status_code' => null, 'status_label' => null, 'count' => null, 'batch' => null ) );",
	] );
	logsSeeded = true;

	console.log( '\n[wp-env] Running Playwright against the real WordPress site.' );
	await run(
		npxCommand,
		[ 'playwright', 'test', '--config=playwright.config.ts' ],
		{
			env: {
				WP_BASE_URL: baseUrl,
				WP_ADMIN_USERNAME: process.env.WP_ADMIN_USERNAME || 'admin',
				WP_ADMIN_PASSWORD: process.env.WP_ADMIN_PASSWORD || 'password',
				WP_E2E_PAGE_ID: fixtureId,
				WP_E2E_BLOCK_PAGE_ID: blockFixtureId,
				WP_E2E_LANDING_PAGE_ID: landingFixtureId,
			},
		}
	);

	console.log( '\n[wp-env] All WordPress integration and E2E checks passed.' );
} catch ( error ) {
	console.error( error );
	process.exitCode = 1;
} finally {
	if ( environmentMayBeRunning ) {
		if ( logsSeeded ) {
			try {
				console.log( '\n[wp-env] Removing synthetic operational log records.' );
				await wpEnv( [
					'run',
					'cli',
					'wp',
					'eval',
					"$repository = new \\Melipayamak\\Otp\\Logging\\LoggingRepository(); $repository->clear_all();",
				] );
			} catch ( error ) {
				console.error( 'Could not remove synthetic operational logs:', error );
				process.exitCode = 1;
			}
		}

		if ( landingFixtureId ) {
			try {
				console.log( '\n[wp-env] Removing the temporary authentication landing-page fixture.' );
				await wpEnv( [ 'run', 'cli', 'wp', 'post', 'delete', landingFixtureId, '--force' ] );
			} catch ( error ) {
				console.error( 'Could not remove the authentication landing-page fixture:', error );
				process.exitCode = 1;
			}
		}

		if ( blockFixtureId ) {
			try {
				console.log( '\n[wp-env] Removing the temporary block editor test page.' );
				await wpEnv( [ 'run', 'cli', 'wp', 'post', 'delete', blockFixtureId, '--force' ] );
			} catch ( error ) {
				console.error( 'Could not remove the block editor E2E page:', error );
				process.exitCode = 1;
			}
		}

		if ( fixtureId ) {
			try {
				console.log( '\n[wp-env] Removing the temporary frontend test page.' );
				await wpEnv( [ 'run', 'cli', 'wp', 'post', 'delete', fixtureId, '--force' ] );
			} catch ( error ) {
				console.error( 'Could not remove the temporary E2E page:', error );
				process.exitCode = 1;
			}
		}

		try {
			console.log( '\n[wp-env] Stopping the isolated WordPress environment.' );
			await wpEnv( [ 'stop' ] );
		} catch ( error ) {
			console.error( 'Could not stop wp-env:', error );
			process.exitCode = 1;
		}
	}

	if ( envFilePrepared ) {
		try {
			if ( envFileExisted ) {
				await writeFile( envFileUrl, originalEnvFile ?? '', 'utf8' );
			} else {
				await unlink( envFileUrl );
			}
		} catch ( error ) {
			if ( error.code !== 'ENOENT' ) {
				console.error( 'Could not restore the temporary E2E environment file:', error );
				process.exitCode = 1;
			}
		}
	}
}

import { defineConfig, devices } from '@playwright/test';
import { getLocalBaseUrl } from './tests/e2e/local-target';

const requiredEnvironment = [
	'WP_BASE_URL',
	'WP_ADMIN_USERNAME',
	'WP_ADMIN_PASSWORD',
];
const missingEnvironment = requiredEnvironment.filter(
	( name ) => ! process.env[ name ]
);

if ( missingEnvironment.length > 0 ) {
	throw new Error(
		`Set these environment variables before running local Playwright tests: ${ missingEnvironment.join(
			', '
		) }`
	);
}

const baseUrl = getLocalBaseUrl();

export default defineConfig( {
	testDir: './tests/e2e',
	fullyParallel: false,
	// wp-env shares one WordPress database; serialize admin login sessions to avoid
	// concurrent auth-cookie/session changes across spec files in CI.
	workers: process.env.CI ? 1 : undefined,
	forbidOnly: Boolean( process.env.CI ),
	retries: 0,
	reporter: 'list',
	use: {
		baseURL: baseUrl.href,
		trace: 'off',
		screenshot: 'only-on-failure',
	},
	projects: [
		{
			name: 'chromium',
			use: { ...devices[ 'Desktop Chrome' ] },
		},
	],
} );

<?php
/**
 * Normalizes user-supplied phone numbers to canonical E.164 form.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Phone;

use libphonenumber\NumberParseException;
use libphonenumber\PhoneNumberFormat;
use libphonenumber\PhoneNumberUtil;
use WP_Error;

/**
 * Shared phone-number normalization and validation boundary.
 */
final class PhoneNumberNormalizer {

	/**
	 * Persian and Arabic-Indic digit mappings.
	 *
	 * @var array<string, string>
	 */
	private const DIGIT_MAP = array(
		'۰' => '0',
		'۱' => '1',
		'۲' => '2',
		'۳' => '3',
		'۴' => '4',
		'۵' => '5',
		'۶' => '6',
		'۷' => '7',
		'۸' => '8',
		'۹' => '9',
		'٠' => '0',
		'١' => '1',
		'٢' => '2',
		'٣' => '3',
		'٤' => '4',
		'٥' => '5',
		'٦' => '6',
		'٧' => '7',
		'٨' => '8',
		'٩' => '9',
	);

	/**
	 * Google libphonenumber metadata-backed parser.
	 *
	 * @var PhoneNumberUtil
	 */
	private $phone_number_util;

	/**
	 * Default region for national-format input.
	 *
	 * @var string
	 */
	private $default_region;

	/**
	 * Creates the normalizer.
	 *
	 * @param PhoneNumberUtil|null $phone_number_util Optional parser for tests.
	 * @param string               $default_region    ISO 3166-1 alpha-2 default region.
	 * @throws \InvalidArgumentException When the default region is not a two-letter code.
	 */
	public function __construct(
		?PhoneNumberUtil $phone_number_util = null,
		string $default_region = 'IR'
	) {
		$default_region = strtoupper( $default_region );

		if ( 1 !== preg_match( '/^[A-Z]{2}$/D', $default_region ) ) {
			throw new \InvalidArgumentException(
				'The default phone region must be a two-letter ISO region code.'
			);
		}

		$this->phone_number_util = $phone_number_util ?? PhoneNumberUtil::getInstance();
		$this->default_region    = $default_region;
	}

	/**
	 * Normalizes and validates a phone number.
	 *
	 * Persian and Arabic-Indic digits are converted to ASCII. Only spaces,
	 * parentheses, periods, and hyphens are accepted as visual separators.
	 *
	 * @param mixed $input User-supplied phone value.
	 * @return string|WP_Error Canonical E.164 value or a validation error.
	 */
	public function normalize( $input ) {
		if ( ! is_string( $input ) ) {
			return new WP_Error( 'invalid_phone_number', 'Enter a valid phone number.' );
		}

		$value = trim( strtr( $input, self::DIGIT_MAP ) );

		if ( '' === $value ) {
			return new WP_Error( 'invalid_phone_number', 'Enter a valid phone number.' );
		}

		$value = preg_replace( '/[\s\p{Z}().-]+/u', '', $value );

		if ( ! is_string( $value ) || 1 !== preg_match( '/^\+?[0-9]+$/D', $value ) ) {
			return new WP_Error(
				'invalid_phone_number',
				'Enter a valid phone number without extensions or letters.'
			);
		}

		if ( 0 === strpos( $value, '00' ) ) {
			$value = '+' . substr( $value, 2 );
		} elseif (
			false === strpos( $value, '+' )
			&& 1 === preg_match( '/^98[0-9]{10}$/D', $value )
		) {
			// Support the common Iranian international form without a plus sign.
			$value = '+' . $value;
		}

		try {
			$region       = 0 === strpos( $value, '+' ) ? null : $this->default_region;
			$phone_number = $this->phone_number_util->parse( $value, $region );

			if ( ! $this->phone_number_util->isValidNumber( $phone_number ) ) {
				return new WP_Error( 'invalid_phone_number', 'Enter a valid phone number.' );
			}

			$canonical = $this->phone_number_util->format( $phone_number, PhoneNumberFormat::E164 );

			if ( 1 !== preg_match( '/^\+[1-9][0-9]{1,14}$/D', $canonical ) ) {
				return new WP_Error( 'invalid_phone_number', 'Enter a valid international phone number.' );
			}

			return $canonical;
		} catch ( NumberParseException $exception ) {
			return new WP_Error( 'invalid_phone_number', 'Enter a valid phone number.' );
		}
	}
}

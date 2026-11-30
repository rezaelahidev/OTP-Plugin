<?php
/**
 * Tests canonical phone-number normalization.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Phone\PhoneNumberNormalizer;
use PHPUnit\Framework\TestCase;
use WP_Error;

final class PhoneNumberNormalizerTest extends TestCase {
	/**
	 * Shared normalizer instance.
	 *
	 * @var PhoneNumberNormalizer
	 */
	private $normalizer;

	protected function setUp(): void {
		$this->normalizer = new PhoneNumberNormalizer();
	}

	public function test_equivalent_iranian_inputs_normalize_to_the_same_e164_value(): void {
		$inputs = array(
			'09123456789',
			'989123456789',
			'+989123456789',
			'00989123456789',
		);

		foreach ( $inputs as $input ) {
			$this->assertSame( '+989123456789', $this->normalizer->normalize( $input ), $input );
		}
	}

	public function test_persian_and_arabic_indic_digits_are_normalized(): void {
		$this->assertSame( '+989123456789', $this->normalizer->normalize( '۰۹۱۲۳۴۵۶۷۸۹' ) );
		$this->assertSame( '+989123456789', $this->normalizer->normalize( '٠٩١٢٣٤٥٦٧٨٩' ) );
	}

	public function test_supported_visual_separators_are_ignored(): void {
		$this->assertSame( '+989123456789', $this->normalizer->normalize( '(0912) 345-6789' ) );
		$this->assertSame( '+989123456789', $this->normalizer->normalize( '+98 912.345.6789' ) );
	}

	public function test_valid_international_numbers_are_preserved_in_e164_form(): void {
		$this->assertSame( '+442071838750', $this->normalizer->normalize( '+44 20 7183 8750' ) );
	}

	public function test_invalid_and_ambiguous_values_fail_closed(): void {
		$invalid_values = array(
			'',
			'123',
			'+999123456789',
			'+98912345678',
			'+98 912 345 6789 ext 12',
			'+98+9123456789',
			'call-me-09123456789',
			array( '09123456789' ),
		);

		foreach ( $invalid_values as $value ) {
			$this->assertInstanceOf( WP_Error::class, $this->normalizer->normalize( $value ) );
		}
	}

	public function test_invalid_default_region_is_rejected(): void {
		$this->expectException( \InvalidArgumentException::class );
		new PhoneNumberNormalizer( null, 'IRN' );
	}
}

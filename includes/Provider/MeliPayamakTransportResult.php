<?php
/**
 * Accepted MeliPayamak send response with its internal provider receipt ID.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

/**
 * Represents provider acceptance, not handset delivery.
 */
final class MeliPayamakTransportResult {

		/**
		 * Provider-assigned receipt identifier.
		 *
		 * @var string
		 */
	private $receipt_id;

	/**
	 * Creates an accepted transport result.
	 *
	 * @param string $receipt_id Provider-assigned send record ID.
	 */
	public function __construct( string $receipt_id ) {
		$this->receipt_id = $receipt_id;
	}

	/**
	 * Returns the provider-assigned record ID for internal correlation only.
	 *
	 * @return string
	 */
	public function receipt_id(): string {
		return $this->receipt_id;
	}
}

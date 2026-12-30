<?php
/**
 * Provider-independent outcome of an OTP delivery attempt.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Authentication;

/**
 * Represents accepted, rejected, or indeterminate delivery without provider coupling.
 */
final class OtpDeliveryResult {

	public const ACCEPTED      = 'accepted';
	public const REJECTED      = 'rejected';
	public const INDETERMINATE = 'indeterminate';

		/**
		 * Delivery outcome status.
		 *
		 * @var string
		 */
	private $status;

		/**
		 * Stable internal failure reason.
		 *
		 * @var string|null
		 */
	private $reason_code;

		/**
		 * Provider receipt identifier for internal correlation.
		 *
		 * @var string|null
		 */
	private $receipt_id;

	/**
	 * Creates a delivery outcome.
	 *
	 * @param string      $status Outcome status.
	 * @param string|null $reason_code Stable internal reason code.
	 * @param string|null $receipt_id Provider receipt, internal metadata only.
	 */
	private function __construct( string $status, ?string $reason_code = null, ?string $receipt_id = null ) {
		$this->status      = $status;
		$this->reason_code = $reason_code;
		$this->receipt_id  = $receipt_id;
	}

	/**
	 * Creates an accepted delivery outcome.
	 *
	 * @param string|null $receipt_id Internal provider receipt ID.
	 * @return self
	 */
	public static function accepted( ?string $receipt_id = null ): self {
		return new self( self::ACCEPTED, null, $receipt_id );
	}

	/**
	 * Creates a definitive rejection outcome.
	 *
	 * @param string $reason_code Stable internal reason code.
	 * @return self
	 */
	public static function rejected( string $reason_code ): self {
		return new self( self::REJECTED, $reason_code );
	}

	/**
	 * Creates an outcome where provider acceptance cannot be determined.
	 *
	 * @param string $reason_code Stable internal reason code.
	 * @return self
	 */
	public static function indeterminate( string $reason_code ): self {
		return new self( self::INDETERMINATE, $reason_code );
	}

	/**
	 * Returns the outcome status.
	 *
	 * @return string
	 */
	public function status(): string {
		return $this->status;
	}

	/**
	 * Whether the provider accepted the request.
	 *
	 * @return bool
	 */
	public function is_accepted(): bool {
		return self::ACCEPTED === $this->status;
	}

	/**
	 * Whether the provider definitively rejected the request.
	 *
	 * @return bool
	 */
	public function is_rejected(): bool {
		return self::REJECTED === $this->status;
	}

	/**
	 * Whether the provider outcome is unknown.
	 *
	 * @return bool
	 */
	public function is_indeterminate(): bool {
		return self::INDETERMINATE === $this->status;
	}

	/**
	 * Returns a stable internal reason code.
	 *
	 * @return string|null
	 */
	public function reason_code(): ?string {
		return $this->reason_code;
	}

	/**
	 * Returns a provider receipt ID as internal metadata only.
	 *
	 * @return string|null
	 */
	public function receipt_id(): ?string {
		return $this->receipt_id;
	}
}

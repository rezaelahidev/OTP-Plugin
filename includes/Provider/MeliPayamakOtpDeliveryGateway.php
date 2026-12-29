<?php
/**
 * MeliPayamak implementation of the authentication OTP delivery boundary.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

use Melipayamak\Otp\Authentication\OtpDeliveryGateway;
use Melipayamak\Otp\Authentication\OtpDeliveryResult;
use WP_Error;

/**
 * Routes OTP delivery to the explicitly configured provider method.
 */
final class MeliPayamakOtpDeliveryGateway implements OtpDeliveryGateway {

	/**
	 * Pattern-variable resolver.
	 *
	 * @var MeliPayamakPatternVariableResolver
	 */
	private MeliPayamakPatternVariableResolver $variable_resolver;

	/**
	 * Voice OTP transport.
	 *
	 * @var MeliPayamakVoiceOtpTransport
	 */
	private MeliPayamakVoiceOtpTransport $voice_transport;

	/**
	 * SMS provider configuration.
	 *
	 * @var MeliPayamakProviderConfiguration|null
	 */
	private ?MeliPayamakProviderConfiguration $sms_configuration;

	/**
	 * Voice provider configuration.
	 *
	 * @var MeliPayamakProviderConfiguration|null
	 */
	private ?MeliPayamakProviderConfiguration $voice_configuration;

	/**
	 * Creates the provider delivery gateway.
	 *
	 * @param MeliPayamakProviderConfiguration        $configuration Validated provider configuration.
	 * @param MeliPayamakOtpTransport                 $transport Provider transport implementation.
	 * @param MeliPayamakRecipientFormatter           $recipient_formatter Formats canonical destinations.
	 * @param MeliPayamakPatternVariableResolver|null $variable_resolver Resolves approved dynamic values.
	 * @param MeliPayamakVoiceOtpTransport|null       $voice_transport Isolated Voice SOAP transport.
	 * @param MeliPayamakProviderConfiguration|null   $sms_configuration Optional SMS-specific configuration.
	 * @param MeliPayamakProviderConfiguration|null   $voice_configuration Optional voice-specific configuration.
	 */
	public function __construct(
		private MeliPayamakProviderConfiguration $configuration,
		private MeliPayamakOtpTransport $transport,
		private MeliPayamakRecipientFormatter $recipient_formatter,
		?MeliPayamakPatternVariableResolver $variable_resolver = null,
		?MeliPayamakVoiceOtpTransport $voice_transport = null,
		?MeliPayamakProviderConfiguration $sms_configuration = null,
		?MeliPayamakProviderConfiguration $voice_configuration = null
	) {
		$this->variable_resolver   = $variable_resolver instanceof MeliPayamakPatternVariableResolver
			? $variable_resolver
			: new MeliPayamakPatternVariableResolver();
		$this->voice_transport     = $voice_transport instanceof MeliPayamakVoiceOtpTransport
			? $voice_transport
			: new MeliPayamakSoapVoiceOtpTransport();
		$this->sms_configuration   = $sms_configuration ?? ( 'voice' !== $configuration->mode() ? $configuration : null );
		$this->voice_configuration = $voice_configuration ?? ( 'voice' === $configuration->mode() ? $configuration : null );
	}

	/**
	 * Checks whether the requested delivery channel has a provider configuration.
	 *
	 * @param string $channel Requested delivery channel.
	 * @return bool Whether the channel is available.
	 */
	public function is_available( string $channel ): bool {
		return 'sms' === $channel ? null !== $this->sms_configuration : ( 'voice' === $channel && null !== $this->voice_configuration );
	}

	/**
	 * Dispatches the existing authentication challenge to the configured method.
	 *
	 * @param string      $phone_e164 Canonical destination.
	 * @param string      $code Generated OTP.
	 * @param bool        $is_test Test delivery flag.
	 * @param int|null    $user_id Verified recipient account, when known.
	 * @param string|null $channel Requested delivery channel.
	 * @return OtpDeliveryResult Provider-independent delivery outcome.
	 */
	public function deliver( string $phone_e164, string $code, bool $is_test = false, ?int $user_id = null, ?string $channel = null ): OtpDeliveryResult {
		$channel       = null === $channel ? ( 'voice' === $this->configuration->mode() ? 'voice' : 'sms' ) : $channel;
		$configuration = 'voice' === $channel ? $this->voice_configuration : ( 'sms' === $channel ? $this->sms_configuration : null );
		if ( null === $configuration ) {
			return OtpDeliveryResult::rejected( 'melipayamak_delivery_channel_unavailable' );
		}
		$destination = $this->recipient_formatter->format( $phone_e164 );
		if ( is_wp_error( $destination ) ) {
			return OtpDeliveryResult::rejected( $destination->get_error_code() );
		}

		// Test deliveries use the same configured provider mode as real authentication.
		// Voice OTP is a separate SOAP operation and does not use a sender line.
		if ( 'voice' === $configuration->mode() ) {
			return $this->normalize_transport_result(
				$this->voice_transport->send_voice_otp(
					$configuration,
					$destination,
					$code
				)
			);
		}

		if ( 'direct_otp' === $configuration->mode() ) {
			return $this->normalize_transport_result(
				$this->transport->send_direct_otp(
					$configuration,
					$destination,
					$code
				)
			);
		}

		if ( 'custom_sms' === $configuration->mode() ) {
			$message = str_replace( '{{otp}}', $code, $configuration->custom_message() );
			return $this->normalize_transport_result(
				$this->transport->send_custom_sms( $configuration, $destination, $message )
			);
		}

		if ( 'smart' === $configuration->mode() ) {
			$senders = $configuration->smart_senders();

			return $this->normalize_transport_result(
				$this->transport->send_smart_sms(
					$configuration,
					$destination,
					$code,
					$senders[0],
					$senders[1],
					$senders[2]
				)
			);
		}

		if ( 'pattern' !== $configuration->mode() ) {
			return OtpDeliveryResult::rejected( 'melipayamak_delivery_mode_invalid' );
		}

		$variables = array();
		foreach ( $configuration->variables() as $argument ) {
			$parts = array();
			foreach ( $argument['parts'] as $part ) {
				$parts[] = 'otp' === $part['type']
					? $code
					: $this->variable_resolver->resolve(
						$part['type'],
						$part['value'],
						$user_id,
						$configuration->custom_fields()
					);
			}
			$variables[] = $this->variable_resolver->sanitize_argument( implode( ' ', $parts ) );
		}

		return $this->normalize_transport_result(
			$this->transport->send_pattern(
				$configuration,
				$destination,
				$variables
			)
		);
	}

	/**
	 * Converts provider-specific transport responses into a provider-independent outcome.
	 *
	 * Network failures, non-success HTTP responses, and malformed success responses are
	 * indeterminate because the provider may have accepted the request before the response
	 * was lost or corrupted. Explicit provider rejections remain rejected outcomes.
	 *
	 * @param true|MeliPayamakTransportResult|WP_Error $result Transport result.
	 * @return OtpDeliveryResult
	 */
	private function normalize_transport_result( $result ): OtpDeliveryResult {
		if ( $result instanceof MeliPayamakTransportResult ) {
			return OtpDeliveryResult::accepted( $result->receipt_id() );
		}

		if ( true === $result ) {
			return OtpDeliveryResult::accepted();
		}

		if ( is_wp_error( $result ) ) {
			$error_code           = $result->get_error_code();
			$indeterminate_errors = array(
				'melipayamak_transport_failed',
				'melipayamak_http_failed',
				'melipayamak_response_invalid',
			);
			if ( in_array( $error_code, $indeterminate_errors, true ) ) {
				return OtpDeliveryResult::indeterminate( $error_code );
			}

			return OtpDeliveryResult::rejected( $error_code );
		}

		return OtpDeliveryResult::rejected( 'provider_result_invalid' );
	}
}

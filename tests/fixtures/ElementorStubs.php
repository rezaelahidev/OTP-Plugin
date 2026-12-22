<?php
/**
 * Minimal Elementor API doubles for isolated integration-adapter tests.
 *
 * @package MelipayamakOTP
 */

namespace Elementor {
	class Controls_Manager {
		const TAB_CONTENT = 'content';
		const TAB_STYLE   = 'style';
		const SELECT      = 'select';
		const TEXT        = 'text';
		const MEDIA       = 'media';
		const COLOR       = 'color';
		const SLIDER      = 'slider';
	}

	class Widget_Base {
		private $test_controls = array();
		private $test_responsive_controls = array();
		private $test_settings = array();
		private $test_id = 'elementor-test-widget';

		protected function start_controls_section( string $id, array $args ): void {}
		protected function end_controls_section(): void {}

		protected function add_control( string $id, array $args ): void {
			$this->test_controls[ $id ] = $args;
		}

		protected function add_responsive_control( string $id, array $args ): void {
			$this->test_responsive_controls[ $id ] = $args;
		}

		public function update_control( string $id, array $args ): void {
			if ( isset( $this->test_controls[ $id ] ) ) {
				$this->test_controls[ $id ] = array_merge( $this->test_controls[ $id ], $args );
			}

			if ( isset( $this->test_responsive_controls[ $id ] ) ) {
				$this->test_responsive_controls[ $id ] = array_merge( $this->test_responsive_controls[ $id ], $args );
			}
		}

		public function run_register_controls(): void {
			$this->register_controls();
		}

		public function run_render(): void {
			$this->render();
		}

		public function set_test_settings( array $settings ): void {
			$this->test_settings = $settings;
		}

		public function set_test_id( string $id ): void {
			$this->test_id = $id;
		}

		public function get_test_controls(): array {
			return $this->test_controls;
		}

		public function get_test_responsive_controls(): array {
			return $this->test_responsive_controls;
		}

		public function get_settings_for_display(): array {
			return $this->test_settings;
		}

		public function get_id(): string {
			return $this->test_id;
		}
	}

	class Plugin {
		public static $instance;
	}
}

namespace {
	if ( ! function_exists( 'sanitize_html_class' ) ) {
		function sanitize_html_class( string $class, string $fallback = '' ): string {
			$sanitized = preg_replace( '/[^A-Za-z0-9_-]/', '', $class );
			return '' === $sanitized ? $fallback : $sanitized;
		}
	}

	if ( ! function_exists( 'absint' ) ) {
		function absint( $value ): int {
			return abs( (int) $value );
		}
	}

	if ( ! function_exists( 'wp_add_inline_style' ) ) {
		function wp_add_inline_style( string $handle, string $css ): bool {
			$GLOBALS['otp_test_inline_styles'][] = array( $handle, $css );
			return true;
		}
	}
}

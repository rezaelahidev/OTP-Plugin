( () => {
	'use strict';

	const strings = window.melipayamakOtpAuth || {};
	const t = ( key, fallback ) => strings[ key ] || fallback;

	class AuthenticationFormModel {
		constructor( form ) {
			this.form = form;
			this.mode = form.dataset.mode || 'otp';
		}

		get purpose() {
			return this.form.dataset.purpose || 'login';
		}

		get phone() {
			return this.form.querySelector( '[name="phone"]' ).value.trim();
		}

		get phoneDigits() {
			return this.phone
				.replace( /[۰-۹]/g, ( digit ) =>
					String( '۰۱۲۳۴۵۶۷۸۹'.indexOf( digit ) )
				)
				.replace( /[٠-٩]/g, ( digit ) =>
					String( '٠١٢٣٤٥٦٧٨٩'.indexOf( digit ) )
				)
				.replace( /\D/g, '' );
		}

		get password() {
			const input = this.form.querySelector( '[name="password"]' );
			return input ? input.value : '';
		}

		get method() {
			if ( this.purpose === 'registration' ) {
				return 'otp';
			}
			if ( this.mode === 'password' ) {
				return 'password';
			}
			if ( this.mode === 'both' && this.password !== '' ) {
				return 'password';
			}
			return 'otp';
		}

		get customFields() {
			const values = {};
			this.form
				.querySelectorAll( '[data-custom-field]' )
				.forEach( ( wrapper ) => {
					const input = wrapper.querySelector(
						'input, select, textarea'
					);
					if ( ! input ) {
						return;
					}
					values[ wrapper.dataset.customField ] =
						input.type === 'checkbox' ? input.checked : input.value;
				} );
			return values;
		}

		get deliveryChannel() {
			const selected =
				this.form.querySelector(
					'[name="delivery_channel"]:checked'
				) || this.form.querySelector( '[name="delivery_channel"]' );
			return selected && [ 'sms', 'voice' ].includes( selected.value )
				? selected.value
				: '';
		}

		set deliveryChannel( value ) {
			if ( ! [ 'sms', 'voice' ].includes( value ) ) {
				return;
			}
			const selected = this.form.querySelector(
				'[name="delivery_channel"][value="' + value + '"]'
			);
			if ( selected ) {
				selected.checked = true;
			}
		}

		get challengeId() {
			return this.form.querySelector( '[name="challenge_id"]' ).value;
		}

		set challengeId( value ) {
			this.form.querySelector( '[name="challenge_id"]' ).value = value;
		}

		get code() {
			const input = this.form.querySelector( '[name="code"]' );
			return input ? input.value.trim() : '';
		}
	}

	class AuthenticationFormView {
		constructor( root, form ) {
			this.root = root;
			this.form = form;
			this.model = new AuthenticationFormModel( form );
			this.message = form.querySelector( '[data-auth-message]' );
			this.submit = form.querySelector( '.mp-otp-auth__submit' );
			this.passwordField = form.querySelector( '[data-password-step]' );
			this.passwordInput = form.querySelector( '[name="password"]' );
			this.phoneInput = form.querySelector( '[name="phone"]' );
			this.codeStep = form.querySelector( '[data-otp-step]' );
			this.codeInput = form.querySelector( '[name="code"]' );
			this.otpDigits = Array.from(
				form.querySelectorAll( '[data-otp-digit]' )
			);
			this.phoneStep = Array.from(
				form.querySelectorAll(
					'[data-phone-step], [data-password-step], [data-custom-field]'
				)
			);
			this.phoneDisplay = form.querySelector(
				'[data-auth-phone-display]'
			);
			this.changePhone = form.querySelector( '[data-auth-change-phone]' );
			this.resend = form.querySelector( '[data-auth-resend]' );
			this.deliverySelector = form.querySelector(
				'[data-delivery-selector]'
			);
			this.forgotTrigger = form.querySelector(
				'[data-auth-forgot-trigger]'
			);
			this.resendTimer = null;
			this.expiryTimer = null;
			this.expiryMessage = form.querySelector( '[data-auth-expiry]' );
		}

		setBusy( busy ) {
			this.form.setAttribute( 'aria-busy', busy ? 'true' : 'false' );
			if ( this.submit ) {
				this.submit.disabled = busy;
				this.submit.setAttribute(
					'aria-disabled',
					busy ? 'true' : 'false'
				);
			}
		}

		showMessage( message, error = false, focus = true ) {
			if ( ! this.message ) {
				return;
			}
			this.message.textContent = message;
			this.message.classList.toggle( 'is-error', error );
			this.message.classList.toggle(
				'is-success',
				! error && Boolean( message )
			);
			this.message.setAttribute( 'role', error ? 'alert' : 'status' );
			this.message.setAttribute(
				'aria-live',
				error ? 'assertive' : 'polite'
			);
			this.message.setAttribute( 'aria-atomic', 'true' );
			if ( message && focus ) {
				this.message.focus();
			}
		}

		showPasswordIfAppropriate() {
			if ( ! this.passwordField ) {
				return;
			}
			const shouldShow =
				this.model.purpose === 'registration'
					? this.model.mode !== 'otp'
					: this.model.mode === 'password' ||
					  ( this.model.mode === 'both' &&
							this.phoneInput.value.trim().length >= 7 );
			this.passwordField.hidden = ! shouldShow;
			if ( this.forgotTrigger ) {
				this.forgotTrigger.hidden =
					this.model.purpose === 'registration';
			}
			if ( this.deliverySelector ) {
				this.deliverySelector.hidden = this.model.method === 'password';
			}
			if ( this.submit && this.model.purpose === 'login' ) {
				const passwordLogin =
					this.model.mode === 'password' ||
					( this.model.mode === 'both' &&
						this.passwordInput &&
						this.passwordInput.value !== '' );
				this.submit.textContent = passwordLogin
					? wp.i18n.__( 'ورود', 'melipayamak-otp' )
					: wp.i18n.__( 'ارسال کد', 'melipayamak-otp' );
			}
			if ( this.passwordInput ) {
				this.passwordInput.required =
					this.model.purpose === 'registration'
						? this.model.mode === 'password'
						: this.model.mode === 'password';
				if ( ! shouldShow ) {
					this.passwordInput.value = '';
				}
			}
		}

		showOtpStep( visible ) {
			if ( this.codeStep ) {
				this.codeStep.hidden = ! visible;
			}
			if ( this.codeInput ) {
				this.codeInput.required = false;
				if ( ! visible ) {
					this.codeInput.value = '';
				}
			}
			this.phoneStep.forEach( ( field ) => {
				if ( visible ) {
					if (
						! Object.prototype.hasOwnProperty.call(
							field.dataset,
							'authWasHidden'
						)
					) {
						field.dataset.authWasHidden = field.hidden
							? 'true'
							: 'false';
					}
					field.hidden = true;
				} else if (
					Object.prototype.hasOwnProperty.call(
						field.dataset,
						'authWasHidden'
					)
				) {
					field.hidden = field.dataset.authWasHidden === 'true';
					delete field.dataset.authWasHidden;
				}
				field
					.querySelectorAll( 'input, select, textarea' )
					.forEach( ( input ) => {
						if ( visible ) {
							if (
								! Object.prototype.hasOwnProperty.call(
									input.dataset,
									'authWasDisabled'
								)
							) {
								input.dataset.authWasDisabled = input.disabled
									? 'true'
									: 'false';
							}
							input.disabled = true;
						} else if (
							Object.prototype.hasOwnProperty.call(
								input.dataset,
								'authWasDisabled'
							)
						) {
							input.disabled =
								input.dataset.authWasDisabled === 'true';
							delete input.dataset.authWasDisabled;
						}
					} );
			} );
			if ( this.resend ) {
				this.resend.hidden = ! visible;
			}
			if ( this.deliverySelector ) {
				this.deliverySelector.disabled = visible;
			}
			if ( ! visible ) {
				this.clearOtpDigits();
			}
			if ( this.submit ) {
				let submitText = wp.i18n.__( 'ارسال کد', 'melipayamak-otp' );
				if ( visible ) {
					submitText = wp.i18n.__( 'تأیید', 'melipayamak-otp' );
				} else if ( this.model.purpose === 'registration' ) {
					submitText = t(
						'create_account',
						wp.i18n.__( 'ایجاد حساب کاربری', 'melipayamak-otp' )
					);
				}
				this.submit.textContent = submitText;
			}
		}

		clearOtpDigits() {
			this.otpDigits.forEach( ( digit ) => {
				digit.value = '';
			} );
			if ( this.codeInput ) {
				this.codeInput.value = '';
			}
		}

		syncOtpCode() {
			const code = this.otpDigits
				.map( ( digit ) => digit.value )
				.join( '' );
			if ( this.codeInput ) {
				this.codeInput.value = code;
			}
			return code;
		}

		distributeOtpCode( value ) {
			const digits = String( value || '' )
				.replace( /[۰-۹]/g, ( digit ) =>
					String( '۰۱۲۳۴۵۶۷۸۹'.indexOf( digit ) )
				)
				.replace( /[٠-٩]/g, ( digit ) =>
					String( '٠١٢٣٤٥٦٧٨٩'.indexOf( digit ) )
				)
				.replace( /\D/g, '' )
				.slice( 0, this.otpDigits.length );
			this.otpDigits.forEach( ( input, index ) => {
				input.value = digits[ index ] || '';
			} );
			this.syncOtpCode();
			if (
				digits.length === this.otpDigits.length &&
				this.otpDigits.length
			) {
				this.otpDigits[ this.otpDigits.length - 1 ].focus();
			}
		}

		formatCountdownNumber( value ) {
			const locale = document.documentElement.lang || 'en';
			return new Intl.NumberFormat( locale, {
				useGrouping: false,
			} ).format( value );
		}

		startExpiryCountdown( seconds ) {
			if ( ! this.expiryMessage ) {
				return;
			}
			window.clearInterval( this.expiryTimer );
			let remaining = Math.max( 0, Number( seconds ) || 0 );
			const secondsLabel = wp.i18n.__(
				'ثانیه مانده تا پایان اعتبار این کد.',
				'melipayamak-otp'
			);
			const expiredLabel = wp.i18n.__(
				'اعتبار این کد به پایان رسیده است.',
				'melipayamak-otp'
			);
			const update = () => {
				this.expiryMessage.setAttribute(
					'aria-live',
					remaining > 0 ? 'off' : 'polite'
				);
				this.expiryMessage.textContent =
					remaining > 0
						? this.formatCountdownNumber( remaining ) +
						  ' ' +
						  secondsLabel
						: expiredLabel;
				if ( remaining <= 0 ) {
					window.clearInterval( this.expiryTimer );
					this.expiryTimer = null;
				}
				remaining -= 1;
			};
			update();
			if ( remaining >= 0 ) {
				this.expiryTimer = window.setInterval( update, 1000 );
			}
		}

		startResendCountdown( seconds ) {
			if ( ! this.resend ) {
				return;
			}
			window.clearInterval( this.resendTimer );
			let remaining = Math.max( 0, Number( seconds ) || 0 );
			const label = t(
				'resend_code',
				wp.i18n.__( 'ارسال مجدد رمز', 'melipayamak-otp' )
			);
			const resendIn = t(
				'resend_in',
				wp.i18n.__( 'ارسال مجدد تا', 'melipayamak-otp' )
			);
			const secondsLabel = wp.i18n.__( 'ثانیه', 'melipayamak-otp' );
			const update = () => {
				this.resend.disabled = remaining > 0;
				const formattedRemaining =
					this.formatCountdownNumber( remaining );
				this.resend.textContent =
					remaining > 0
						? `${ resendIn } ${ formattedRemaining } ${ secondsLabel }`
						: label;
				if ( remaining <= 0 ) {
					window.clearInterval( this.resendTimer );
					this.resendTimer = null;
				}
				remaining -= 1;
			};
			update();
			this.resendTimer = window.setInterval( update, 1000 );
		}

		clearErrors() {
			this.form
				.querySelectorAll( '[data-field-error]' )
				.forEach( ( item ) => item.remove() );
			this.form
				.querySelectorAll( '[aria-invalid="true"]' )
				.forEach( ( item ) => {
					item.removeAttribute( 'aria-invalid' );
					item.removeAttribute( 'aria-describedby' );
				} );
		}

		showFieldError( field ) {
			if (
				typeof field !== 'string' ||
				! field.startsWith( 'custom_fields.' )
			) {
				return;
			}
			const key = field.slice( 'custom_fields.'.length );
			const wrapper = Array.from(
				this.form.querySelectorAll( '[data-custom-field]' )
			).find( ( item ) => item.dataset.customField === key );
			const input =
				wrapper && wrapper.querySelector( 'input, select, textarea' );
			if ( ! input ) {
				return;
			}
			// Reveal only a field rejected by server-side registration validation.
			// Keep the active challenge and entered OTP intact for correction.
			wrapper.hidden = false;
			input.disabled = false;
			const error = document.createElement( 'p' );
			error.className = 'mp-otp-auth__field-error';
			error.dataset.fieldError = 'true';
			error.id = this.root.id + '-error-' + key;
			error.setAttribute( 'role', 'alert' );
			const fieldError = wp.i18n.__(
				'لطفاً این فیلد را بررسی کنید.',
				'melipayamak-otp'
			);
			error.textContent = t( 'field_error', fieldError );
			input.setAttribute( 'aria-invalid', 'true' );
			input.setAttribute( 'aria-describedby', error.id );
			wrapper.appendChild( error );
			input.focus();
		}

		resetForPhoneChange() {
			this.model.challengeId = '';
			if ( this.passwordInput ) {
				this.passwordInput.value = '';
			}
			window.clearInterval( this.expiryTimer );
			window.clearInterval( this.resendTimer );
			this.expiryTimer = null;
			this.resendTimer = null;
			if ( this.expiryMessage ) {
				this.expiryMessage.textContent = '';
			}
			this.showOtpStep( false );
			this.showMessage( '', false, false );
			this.clearErrors();
			this.showPasswordIfAppropriate();
		}
	}

	class AuthenticationFormController {
		constructor( root, form ) {
			this.root = root;
			this.form = form;
			this.model = new AuthenticationFormModel( form );
			this.view = new AuthenticationFormView( root, form );
			this.lastPhone = this.model.phone;
			this.autoSubmittedPhone = '';
			this.bind();
		}

		redirectAfterAuthentication() {
			const redirectUrl = this.root.dataset.authRedirectUrl;
			if ( redirectUrl ) {
				window.location.assign( redirectUrl );
				return;
			}
			window.location.reload();
		}

		async request( endpoint, payload ) {
			let response;
			try {
				response = await fetch(
					this.root.dataset.restBase + '/auth/' + endpoint,
					{
						method: 'POST',
						credentials: 'same-origin',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify( payload ),
					}
				);
			} catch ( error ) {
				throw new Error(
					t( 'network_error', t( 'request_error', '' ) )
				);
			}

			let result = {};
			try {
				const parsed = await response.json();
				result = parsed && typeof parsed === 'object' ? parsed : {};
			} catch ( error ) {
				throw new Error(
					t( 'invalid_server_response', t( 'request_error', '' ) )
				);
			}
			if ( ! response.ok ) {
				const requestError = t(
					'request_error',
					wp.i18n.__(
						'انجام درخواست ممکن نشد. لطفاً دوباره تلاش کنید.',
						'melipayamak-otp'
					)
				);
				const messages = {
					otp_rate_limited: t( 'otp_rate_limited', requestError ),
					otp_challenge_unavailable: t(
						'otp_challenge_unavailable',
						''
					),
					otp_delivery_unavailable: t(
						'otp_delivery_unavailable',
						''
					),
					registration_password_required: t(
						'registration_password_required',
						''
					),
					registration_password_invalid: t(
						'registration_password_invalid',
						''
					),
					registration_role_unavailable: t(
						'registration_role_unavailable',
						''
					),
					registration_fields_invalid: t(
						'registration_fields_invalid',
						''
					),
					registration_field_unknown: t(
						'registration_field_unknown',
						''
					),
					registration_field_invalid: t(
						'registration_field_invalid',
						''
					),
					authentication_failed: t(
						'authentication_failed',
						requestError
					),
				};
				let message = messages[ result.code ] || '';
				if ( ! message && response.status === 410 ) {
					message = t(
						'code_expired',
						wp.i18n.__(
							'اعتبار این کد به پایان رسیده است.',
							'melipayamak-otp'
						)
					);
				} else if ( ! message && response.status === 429 ) {
					message = t( 'otp_rate_limited', requestError );
				} else if ( ! message && response.status >= 500 ) {
					message = t(
						'authentication_service_unavailable',
						t( 'request_error', '' )
					);
				} else if ( ! message && result.data && result.data.field ) {
					message = t(
						'registration_fields_invalid',
						t( 'request_error', '' )
					);
				} else if ( ! message ) {
					message = t( 'authentication_failed', requestError );
				}
				const failure = new Error( message );
				failure.field =
					result.data && result.data.field ? result.data.field : '';
				throw failure;
			}
			return result;
		}

		async requestOtp( resend = false ) {
			const payload = {
				phone: this.model.phone,
				purpose: this.model.purpose,
			};
			const channel = this.model.deliveryChannel;
			if ( channel ) {
				payload.channel = channel;
			}
			if ( resend && this.model.challengeId ) {
				payload.resend_challenge_id = this.model.challengeId;
			}
			const result = await this.request( 'otp/request', payload );
			if (
				result.channel &&
				[ 'sms', 'voice' ].includes( result.channel )
			) {
				this.model.deliveryChannel = result.channel;
			}
			this.model.challengeId = result.challenge_id;
			if ( this.view.phoneDisplay ) {
				this.view.phoneDisplay.textContent = this.model.phone;
			}
			if ( this.view.codeStep && this.view.codeStep.hidden ) {
				this.view.showOtpStep( true );
			}
			this.view.startResendCountdown( result.resend_after );
			this.view.startExpiryCountdown( result.expires_in );
			if ( this.view.otpDigits.length ) {
				this.view.otpDigits[ 0 ].focus();
			} else if ( this.view.codeInput ) {
				this.view.codeInput.focus();
			}
			this.view.showMessage(
				t(
					'otp_prompt',
					wp.i18n.__(
						'رمز یک‌بارمصرف ارسال‌شده به شماره تلفنتان را وارد کنید.',
						'melipayamak-otp'
					)
				),
				false,
				false
			);
		}

		async verifyOtp() {
			const payload = {
				phone: this.model.phone,
				challenge_id: this.model.challengeId,
				code: this.model.code,
				password:
					this.model.purpose === 'registration'
						? this.model.password
						: '',
			};
			if ( this.model.purpose === 'registration' ) {
				payload.custom_fields = this.model.customFields;
			}
			await this.request( 'otp/verify', payload );
			const successMessage =
				this.model.purpose === 'registration'
					? t(
							'registration_success',
							wp.i18n.__(
								'حساب کاربری شما با موفقیت ایجاد شد و وارد شدید.',
								'melipayamak-otp'
							)
					  )
					: t(
							'login_success',
							wp.i18n.__(
								'با موفقیت وارد حساب کاربری خود شدید.',
								'melipayamak-otp'
							)
					  );
			this.view.showMessage( successMessage );
			this.redirectAfterAuthentication();
		}

		async autoRequestOtp() {
			if ( this.form.getAttribute( 'aria-busy' ) === 'true' ) {
				return;
			}
			this.view.setBusy( true );
			this.view.showMessage( '', false, false );
			try {
				await this.requestOtp();
			} catch ( error ) {
				this.autoSubmittedPhone = '';
				this.view.showMessage(
					error instanceof Error ? error.message : '',
					true
				);
			} finally {
				this.view.setBusy( false );
			}
		}

		autoSubmitCompleteOtp() {
			if (
				this.model.challengeId &&
				this.view.codeStep &&
				! this.view.codeStep.hidden &&
				this.view.otpDigits.length &&
				this.view.syncOtpCode().length === this.view.otpDigits.length &&
				this.form.getAttribute( 'aria-busy' ) !== 'true'
			) {
				this.form.requestSubmit();
			}
		}

		async submit() {
			if (
				this.model.purpose === 'login' &&
				this.model.method === 'password'
			) {
				await this.request( 'password/login', {
					phone: this.model.phone,
					password: this.model.password,
				} );
				const loginSuccess = t(
					'login_success',
					wp.i18n.__(
						'با موفقیت وارد حساب کاربری خود شدید.',
						'melipayamak-otp'
					)
				);
				this.view.showMessage( loginSuccess );
				this.redirectAfterAuthentication();
				return;
			}
			if ( ! this.model.challengeId ) {
				await this.requestOtp();
				return;
			}
			await this.verifyOtp();
		}

		bind() {
			this.form.addEventListener( 'submit', async ( event ) => {
				event.preventDefault();
				if ( this.form.getAttribute( 'aria-busy' ) === 'true' ) {
					return;
				}
				this.view.clearErrors();
				if (
					this.model.challengeId &&
					this.view.otpDigits.length &&
					this.view.syncOtpCode().length !==
						this.view.otpDigits.length
				) {
					this.view.showMessage(
						t(
							'otp_incomplete',
							wp.i18n.__(
								'لطفاً کد تأیید را کامل وارد کنید.',
								'melipayamak-otp'
							)
						),
						true
					);
					const firstEmpty = this.view.otpDigits.find(
						( digit ) => ! digit.value
					);
					if ( firstEmpty ) {
						firstEmpty.focus();
					}
					return;
				}
				if ( ! this.form.checkValidity() ) {
					this.form.reportValidity();
					return;
				}
				this.view.setBusy( true );
				this.view.showMessage( '', false, false );
				try {
					await this.submit();
				} catch ( error ) {
					const field = error && error.field ? error.field : '';
					this.view.showFieldError( field );
					const fallbackMessage = t(
						'request_error',
						wp.i18n.__(
							'انجام درخواست ممکن نشد.',
							'melipayamak-otp'
						)
					);
					this.view.showMessage(
						error instanceof Error
							? error.message
							: fallbackMessage,
						true,
						! field.startsWith( 'custom_fields.' )
					);
				} finally {
					this.view.setBusy( false );
				}
			} );

			this.form
				.querySelectorAll( '[name="delivery_channel"]' )
				.forEach( ( input ) => {
					input.addEventListener( 'change', () => {
						if ( this.model.challengeId ) {
							return;
						}
						this.autoSubmittedPhone = '';
						if (
							this.model.phoneDigits.length === 11 &&
							this.view.phoneInput.checkValidity()
						) {
							this.autoSubmittedPhone = this.model.phoneDigits;
							this.autoRequestOtp();
						}
					} );
				} );

			this.view.phoneInput.addEventListener( 'input', () => {
				const phone = this.model.phone;
				if ( this.lastPhone && phone !== this.lastPhone ) {
					this.view.resetForPhoneChange();
					if ( this.view.passwordInput ) {
						this.view.passwordInput.value = '';
					}
				}
				this.lastPhone = phone;
				this.view.showPasswordIfAppropriate();

				const phoneDigits = this.model.phoneDigits;
				if ( phoneDigits.length !== 11 ) {
					this.autoSubmittedPhone = '';
					return;
				}

				if (
					phoneDigits !== this.autoSubmittedPhone &&
					! this.model.challengeId &&
					this.model.method === 'otp' &&
					! (
						this.model.purpose === 'login' &&
						this.model.mode === 'both' &&
						this.view.passwordField &&
						! this.view.passwordField.hidden
					) &&
					this.view.phoneInput.checkValidity() &&
					! (
						this.view.passwordInput &&
						this.view.passwordInput.required &&
						! this.view.passwordInput.value
					)
				) {
					this.autoSubmittedPhone = phoneDigits;
					this.autoRequestOtp();
				}
			} );

			if ( this.view.passwordInput ) {
				this.view.passwordInput.addEventListener( 'input', () => {
					this.view.showPasswordIfAppropriate();
					if ( this.model.challengeId ) {
						this.view.resetForPhoneChange();
					}
				} );
			}

			this.form
				.querySelectorAll(
					'[data-custom-field] input, [data-custom-field] select'
				)
				.forEach( ( input ) =>
					input.addEventListener( 'input', () => {
						input.removeAttribute( 'aria-invalid' );
						const wrapper = input.closest( '[data-custom-field]' );
						if ( wrapper ) {
							wrapper
								.querySelectorAll( '[data-field-error]' )
								.forEach( ( item ) => item.remove() );
						}
					} )
				);

			if ( this.view.changePhone ) {
				this.view.changePhone.addEventListener( 'click', () => {
					this.autoSubmittedPhone = '';
					this.view.resetForPhoneChange();
					this.view.phoneInput.focus();
				} );
			}

			this.view.otpDigits.forEach( ( digit, index ) => {
				digit.addEventListener( 'input', () => {
					const normalized = digit.value
						.replace( /[۰-۹]/g, ( value ) =>
							String( '۰۱۲۳۴۵۶۷۸۹'.indexOf( value ) )
						)
						.replace( /[٠-٩]/g, ( value ) =>
							String( '٠١٢٣٤٥٦٧٨٩'.indexOf( value ) )
						)
						.replace( /\D/g, '' );
					if ( normalized.length > 1 ) {
						this.view.distributeOtpCode( normalized );
						return;
					}
					digit.value = normalized.slice( 0, 1 );
					this.view.syncOtpCode();
					if ( digit.value && this.view.otpDigits[ index + 1 ] ) {
						this.view.otpDigits[ index + 1 ].focus();
					}
					this.autoSubmitCompleteOtp();
				} );
				digit.addEventListener( 'keydown', ( event ) => {
					if (
						event.key === 'Backspace' &&
						! digit.value &&
						this.view.otpDigits[ index - 1 ]
					) {
						event.preventDefault();
						this.view.otpDigits[ index - 1 ].value = '';
						this.view.syncOtpCode();
						this.view.otpDigits[ index - 1 ].focus();
					} else if (
						event.key === 'ArrowLeft' &&
						this.view.otpDigits[ index - 1 ]
					) {
						event.preventDefault();
						this.view.otpDigits[ index - 1 ].focus();
					} else if (
						event.key === 'ArrowRight' &&
						this.view.otpDigits[ index + 1 ]
					) {
						event.preventDefault();
						this.view.otpDigits[ index + 1 ].focus();
					}
				} );
				digit.addEventListener( 'paste', ( event ) => {
					const pasted =
						event.clipboardData &&
						event.clipboardData.getData( 'text' );
					if ( pasted ) {
						event.preventDefault();
						this.view.distributeOtpCode( pasted );
						this.autoSubmitCompleteOtp();
					}
				} );
			} );

			if ( this.view.resend ) {
				this.view.resend.addEventListener( 'click', async () => {
					if ( this.view.resend.disabled ) {
						return;
					}
					this.view.setBusy( true );
					try {
						await this.requestOtp( true );
					} catch ( error ) {
						this.view.showMessage( error.message, true );
					} finally {
						this.view.setBusy( false );
					}
				} );
			}

			const registrationTrigger = this.root.querySelector(
				'[data-auth-register-trigger]'
			);
			if ( registrationTrigger ) {
				registrationTrigger.addEventListener( 'click', () => {
					const registration = this.model.purpose !== 'registration';
					this.form.dataset.purpose = registration
						? 'registration'
						: 'login';
					this.model = new AuthenticationFormModel( this.form );
					this.view.model = this.model;
					this.view.showOtpStep( false );
					this.view.showPasswordIfAppropriate();
					this.view.showMessage( '', false, false );
					if ( this.view.passwordInput ) {
						this.view.passwordInput.value = '';
						this.view.passwordInput.autocomplete = registration
							? 'new-password'
							: 'current-password';
						if ( registration ) {
							this.view.passwordInput.setAttribute(
								'minlength',
								'12'
							);
						} else {
							this.view.passwordInput.removeAttribute(
								'minlength'
							);
						}
					}
					registrationTrigger.textContent = registration
						? t(
								'back_to_login',
								wp.i18n.__(
									'بازگشت به ورود',
									'melipayamak-otp'
								)
						  )
						: t(
								'create_account_cta',
								wp.i18n.__(
									'تازه به جمع ما پیوسته‌اید؟ حساب کاربری بسازید',
									'melipayamak-otp'
								)
						  );
					this.view.phoneInput.focus();
				} );
			}

			this.view.showPasswordIfAppropriate();
		}
	}

	class PasswordRecoveryController {
		constructor( root, section ) {
			this.root = root;
			this.section = section;
			this.form = section.querySelector(
				'[data-password-recovery-form]'
			);
			this.main = root.querySelector( '[data-auth-main]' );
			this.phoneStep = section.querySelector(
				'[data-recovery-phone-step]'
			);
			this.codeStep = section.querySelector(
				'[data-recovery-code-step]'
			);
			this.passwordStep = section.querySelector(
				'[data-recovery-password-step]'
			);
			this.phoneInput = this.form.querySelector( '[name="phone"]' );
			this.codeInput = this.form.querySelector( '[name="code"]' );
			this.passwordInput = this.form.querySelector( '[name="password"]' );
			this.confirmationInput = this.form.querySelector(
				'[name="password_confirmation"]'
			);
			this.challengeInput = this.form.querySelector(
				'[name="challenge_id"]'
			);
			this.phoneDisplay = section.querySelector(
				'[data-recovery-phone-display]'
			);
			this.message = section.querySelector( '[data-recovery-message]' );
			this.submitButton = section.querySelector(
				'[data-recovery-submit]'
			);
			this.resend = section.querySelector( '[data-recovery-resend]' );
			this.back = section.querySelector( '[data-auth-recovery-back]' );
			this.changePhone = section.querySelector(
				'[data-recovery-change-phone]'
			);
			this.resendTimer = null;
			this.expiryTimer = null;
			this.expiryMessage = section.querySelector(
				'[data-recovery-expiry]'
			);
			this.bind();
		}

		showMessage( message, error = false ) {
			if ( ! this.message ) {
				return;
			}
			this.message.textContent = message;
			this.message.classList.toggle( 'is-error', error );
			this.message.classList.toggle(
				'is-success',
				! error && Boolean( message )
			);
			this.message.setAttribute( 'role', error ? 'alert' : 'status' );
			this.message.setAttribute(
				'aria-live',
				error ? 'assertive' : 'polite'
			);
			if ( message ) {
				this.message.focus();
			}
		}

		setBusy( busy ) {
			this.form.setAttribute( 'aria-busy', busy ? 'true' : 'false' );
			this.submitButton.disabled = busy;
		}

		async request( endpoint, payload ) {
			let response;
			try {
				response = await fetch(
					this.root.dataset.restBase + '/auth/' + endpoint,
					{
						method: 'POST',
						credentials: 'same-origin',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify( payload ),
					}
				);
			} catch ( error ) {
				throw new Error(
					t(
						'network_error',
						'ارتباط با سرور برقرار نشد. دوباره تلاش کنید.'
					)
				);
			}

			let result = {};
			try {
				const parsed = await response.json();
				result = parsed && typeof parsed === 'object' ? parsed : {};
			} catch ( error ) {
				throw new Error(
					t(
						'invalid_server_response',
						'پاسخ سرور قابل خواندن نبود.'
					)
				);
			}

			if ( ! response.ok ) {
				let message = t(
					'authentication_failed',
					'اطلاعات واردشده معتبر نیست. لطفاً دوباره بررسی کنید.'
				);
				if (
					result.code === 'otp_rate_limited' ||
					response.status === 429
				) {
					message = t(
						'otp_rate_limited',
						'لطفاً پیش از تلاش دوباره کمی صبر کنید.'
					);
				} else if ( result.code === 'otp_delivery_unavailable' ) {
					message = t(
						'otp_delivery_unavailable',
						'در حال حاضر امکان ارسال کد وجود ندارد. لطفاً بعداً دوباره تلاش کنید.'
					);
				}
				throw new Error( message );
			}
			return result;
		}

		setRecoveryStep( active ) {
			this.phoneStep.hidden = active !== 'phone';
			this.codeStep.hidden = active === 'phone' || active === 'complete';
			this.passwordStep.hidden =
				active === 'phone' || active === 'complete';
			this.phoneInput.required = active === 'phone';
			this.codeInput.required = active === 'code';
			this.passwordInput.required = active === 'code';
			this.confirmationInput.required = active === 'code';
			this.submitButton.hidden = active === 'complete';
			if ( this.resend ) {
				this.resend.hidden = active !== 'code';
			}
			if ( this.expiryMessage ) {
				this.expiryMessage.hidden = active !== 'code';
			}
			if ( active === 'phone' ) {
				this.submitButton.textContent = t(
					'recovery_send_code',
					'ارسال کد بازیابی'
				);
			} else if ( active === 'code' ) {
				this.submitButton.textContent = t(
					'recovery_reset_password',
					'تغییر گذرواژه'
				);
			}
		}

		resetForm() {
			window.clearInterval( this.resendTimer );
			window.clearInterval( this.expiryTimer );
			this.resendTimer = null;
			this.expiryTimer = null;
			if ( this.expiryMessage ) {
				this.expiryMessage.textContent = '';
			}
			this.challengeInput.value = '';
			this.codeInput.value = '';
			this.passwordInput.value = '';
			this.confirmationInput.value = '';
			this.phoneDisplay.textContent = '';
			this.setRecoveryStep( 'phone' );
			this.resend.hidden = true;
			this.resend.disabled = true;
			this.showMessage( '', false );
		}

		showRecovery() {
			if ( this.main ) {
				this.main.hidden = true;
			}
			this.section.hidden = false;
			this.resetForm();
			this.phoneInput.focus();
		}

		showAuthentication() {
			this.section.hidden = true;
			if ( this.main ) {
				this.main.hidden = false;
			}
			this.resetForm();
			const loginPhone =
				this.main &&
				this.main.querySelector(
					'[data-purpose="login"] [name="phone"]'
				);
			if ( loginPhone ) {
				loginPhone.focus();
			}
		}

		formatCountdownNumber( value ) {
			const locale = document.documentElement.lang || 'en';
			return new Intl.NumberFormat( locale, {
				useGrouping: false,
			} ).format( value );
		}

		startExpiryCountdown( seconds ) {
			if ( ! this.expiryMessage ) {
				return;
			}
			window.clearInterval( this.expiryTimer );
			let remaining = Math.max( 0, Number( seconds ) || 0 );
			const secondsLabel = wp.i18n.__(
				'ثانیه مانده تا پایان اعتبار این کد.',
				'melipayamak-otp'
			);
			const expiredLabel = wp.i18n.__(
				'اعتبار این کد به پایان رسیده است.',
				'melipayamak-otp'
			);
			const update = () => {
				this.expiryMessage.setAttribute(
					'aria-live',
					remaining > 0 ? 'off' : 'polite'
				);
				this.expiryMessage.textContent =
					remaining > 0
						? this.formatCountdownNumber( remaining ) +
						  ' ' +
						  secondsLabel
						: expiredLabel;
				if ( remaining <= 0 ) {
					window.clearInterval( this.expiryTimer );
					this.expiryTimer = null;
				}
				remaining -= 1;
			};
			update();
			if ( remaining >= 0 ) {
				this.expiryTimer = window.setInterval( update, 1000 );
			}
		}

		startResendCountdown( seconds ) {
			if ( ! this.resend ) {
				return;
			}
			window.clearInterval( this.resendTimer );
			let remaining = Math.max( 0, Number( seconds ) || 0 );
			const label = t(
				'resend_code',
				wp.i18n.__( 'ارسال مجدد رمز', 'melipayamak-otp' )
			);
			const resendIn = t(
				'resend_in',
				wp.i18n.__( 'ارسال مجدد تا', 'melipayamak-otp' )
			);
			const secondsLabel = wp.i18n.__( 'ثانیه', 'melipayamak-otp' );
			const update = () => {
				this.resend.disabled = remaining > 0;
				const formattedRemaining =
					this.formatCountdownNumber( remaining );
				this.resend.textContent =
					remaining > 0
						? `${ resendIn } ${ formattedRemaining } ${ secondsLabel }`
						: label;
				if ( remaining <= 0 ) {
					window.clearInterval( this.resendTimer );
					this.resendTimer = null;
				}
				remaining -= 1;
			};
			update();
			if ( remaining >= 0 ) {
				this.resendTimer = window.setInterval( update, 1000 );
			}
		}

		async requestOtp( resend = false ) {
			const payload = {
				phone: this.phoneInput.value.trim(),
				purpose: 'password_reset',
			};
			if ( resend && this.challengeInput.value ) {
				payload.resend_challenge_id = this.challengeInput.value;
			}
			const result = await this.request( 'otp/request', payload );
			if (
				typeof result.challenge_id !== 'string' ||
				! /^[a-f0-9]{64}$/.test( result.challenge_id )
			) {
				throw new Error(
					t(
						'invalid_server_response',
						'پاسخ سرور قابل خواندن نبود.'
					)
				);
			}
			this.challengeInput.value = result.challenge_id;
			if ( resend ) {
				// A replacement challenge invalidates the previously entered code.
				this.codeInput.value = '';
			}
			this.phoneDisplay.textContent = this.phoneInput.value.trim();
			this.setRecoveryStep( 'code' );
			this.startResendCountdown( result.resend_after );
			this.startExpiryCountdown( result.expires_in );
			this.showMessage(
				t(
					'recovery_generic_prompt',
					'اگر این شماره به حساب کاربری تأییدشده‌ای متصل باشد، کد بازیابی برای آن ارسال می‌شود.'
				)
			);
			this.codeInput.focus();
		}

		async resetPassword() {
			if ( this.passwordInput.value !== this.confirmationInput.value ) {
				this.showMessage(
					t(
						'recovery_password_mismatch',
						'گذرواژه و تکرار آن یکسان نیستند.'
					),
					true
				);
				this.confirmationInput.focus();
				return;
			}
			await this.request( 'password/reset', {
				phone: this.phoneInput.value.trim(),
				challenge_id: this.challengeInput.value,
				code: this.codeInput.value.trim(),
				password: this.passwordInput.value,
				password_confirmation: this.confirmationInput.value,
			} );
			this.setRecoveryStep( 'complete' );
			window.clearInterval( this.resendTimer );
			window.clearInterval( this.expiryTimer );
			this.resendTimer = null;
			this.expiryTimer = null;
			this.resend.hidden = true;
			this.showMessage(
				t(
					'recovery_success',
					'گذرواژه با موفقیت تغییر کرد. اکنون می‌توانید وارد شوید.'
				)
			);
			this.back.focus();
		}

		async handleSubmit() {
			if ( ! this.challengeInput.value ) {
				await this.requestOtp();
				return;
			}
			await this.resetPassword();
		}

		bind() {
			this.root
				.querySelectorAll( '[data-auth-forgot-trigger]' )
				.forEach( ( trigger ) => {
					trigger.addEventListener( 'click', () =>
						this.showRecovery()
					);
				} );
			this.back.addEventListener( 'click', () =>
				this.showAuthentication()
			);
			this.changePhone.addEventListener( 'click', () => {
				this.resetForm();
				this.phoneInput.focus();
			} );
			this.form.addEventListener( 'submit', async ( event ) => {
				event.preventDefault();
				if ( this.form.getAttribute( 'aria-busy' ) === 'true' ) {
					return;
				}
				if ( ! this.form.checkValidity() ) {
					this.form.reportValidity();
					return;
				}
				this.setBusy( true );
				this.showMessage( '', false );
				try {
					await this.handleSubmit();
				} catch ( error ) {
					this.showMessage(
						error instanceof Error
							? error.message
							: t(
									'request_error',
									'انجام درخواست ممکن نشد. دوباره تلاش کنید.'
							  ),
						true
					);
				} finally {
					this.setBusy( false );
				}
			} );
			this.resend.addEventListener( 'click', async () => {
				if (
					this.resend.disabled ||
					! this.challengeInput.value ||
					this.form.getAttribute( 'aria-busy' ) === 'true'
				) {
					return;
				}
				this.setBusy( true );
				try {
					await this.requestOtp( true );
				} catch ( error ) {
					this.showMessage( error.message, true );
				} finally {
					this.setBusy( false );
				}
			} );
		}
	}

	const initialize = ( root ) => {
		if ( root.dataset.authInitialized === 'true' ) {
			return;
		}
		root.dataset.authInitialized = 'true';

		root.querySelectorAll( '[data-otp-auth-form]' ).forEach( ( form ) => {
			new AuthenticationFormController( root, form );
		} );

		const recovery = root.querySelector( '[data-password-recovery]' );
		if ( recovery ) {
			new PasswordRecoveryController( root, recovery );
		}

		const tabs = root.querySelectorAll(
			'[data-auth-purpose][data-auth-tab]'
		);
		const panels = root.querySelectorAll( '[data-auth-panel]' );
		tabs.forEach( ( tab ) =>
			tab.addEventListener( 'click', ( event ) => {
				const purpose = tab.dataset.authPurpose;
				tabs.forEach( ( item ) => {
					const active = item === tab;
					item.classList.toggle( 'is-active', active );
					item.setAttribute(
						'aria-selected',
						active ? 'true' : 'false'
					);
					item.setAttribute( 'tabindex', active ? '0' : '-1' );
				} );
				panels.forEach( ( panel ) => {
					panel.hidden = panel.dataset.authPanel !== purpose;
				} );
				const activePanel = root.querySelector(
					'[data-auth-panel="' + purpose + '"]'
				);
				const phone =
					activePanel &&
					activePanel.querySelector( '[name="phone"]' );
				if ( phone && event.detail > 0 ) {
					phone.focus();
				}
			} )
		);

		// Follow the expected keyboard interaction model for horizontal tabs.
		tabs.forEach( ( tab, index ) => {
			tab.addEventListener( 'keydown', ( event ) => {
				const isRtl = root.getAttribute( 'dir' ) === 'rtl';
				let nextIndex = index;

				if ( event.key === 'Home' ) {
					nextIndex = 0;
				} else if ( event.key === 'End' ) {
					nextIndex = tabs.length - 1;
				} else if ( event.key === 'ArrowRight' ) {
					nextIndex =
						( index + ( isRtl ? -1 : 1 ) + tabs.length ) %
						tabs.length;
				} else if ( event.key === 'ArrowLeft' ) {
					nextIndex =
						( index + ( isRtl ? 1 : -1 ) + tabs.length ) %
						tabs.length;
				} else {
					return;
				}

				event.preventDefault();
				tabs[ nextIndex ].focus();
				tabs[ nextIndex ].click();
			} );
		} );
	};

	document
		.querySelectorAll( '.mp-otp-auth[data-rest-base]' )
		.forEach( initialize );
} )();

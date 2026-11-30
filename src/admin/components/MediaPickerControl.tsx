import { __ } from '@wordpress/i18n';

type MediaSelectionItem = {
  toJSON: () => { id?: number };
};

type MediaSelection = {
  first: () => MediaSelectionItem;
};

type MediaFrame = {
  on: ( event: 'select', callback: () => void ) => void;
  state: () => { get: ( key: 'selection' ) => MediaSelection };
  open: () => void;
};

type MediaFactory = ( options: {
  title: string;
  button: { text: string };
  library: { type: 'image' };
  multiple: false;
} ) => MediaFrame;

type WordPressMediaWindow = Window & {
  wp?: { media?: MediaFactory };
};

type MediaPickerControlProps = {
  id: string;
  label: string;
  attachmentId: number;
  onChange: ( attachmentId: number ) => void;
  description?: string;
};

export function MediaPickerControl( {
  id,
  label,
  attachmentId,
  onChange,
  description,
}: MediaPickerControlProps ) {
  function openMediaLibrary() {
    const media = ( window as WordPressMediaWindow ).wp?.media;

    if ( ! media ) {
      return;
    }

    const frame = media( {
      title: __( 'Select a logo', 'melipayamak-otp' ),
      button: { text: __( 'Use this image', 'melipayamak-otp' ) },
      library: { type: 'image' },
      multiple: false,
    } );

    frame.on( 'select', () => {
      const selected = frame.state().get( 'selection' ).first().toJSON();

      if (
        typeof selected.id === 'number' &&
        Number.isSafeInteger( selected.id ) &&
        selected.id > 0
      ) {
        onChange( selected.id );
      }
    } );
    frame.open();
  }

  return (
    <div className="otp-app__field otp-app__media-picker">
      <span className="otp-app__field-label" id={ id + '-label' }>
        { label }
      </span>
      { description && (
        <p
          className="otp-app__field-description"
          id={ id + '-description' }
        >
          { description }
        </p>
      ) }
      <p
        className="otp-app__field-description"
        role="status"
        aria-live="polite"
      >
        { attachmentId > 0
          ? __( 'Selected image attachment', 'melipayamak-otp' ) +
            ' #' +
            attachmentId
          : __(
              'No logo selected. The default MeliPayamak wordmark will be used.',
              'melipayamak-otp',
            ) }
      </p>
      <div className="otp-app__media-picker-actions">
        <button
          aria-describedby={
            description ? id + '-description' : undefined
          }
          aria-labelledby={ id + '-label' }
          className="button button-secondary"
          onClick={ openMediaLibrary }
          type="button"
        >
          { attachmentId > 0
            ? __( 'Change image', 'melipayamak-otp' )
            : __( 'Choose image', 'melipayamak-otp' ) }
        </button>
        { attachmentId > 0 && (
          <button
            className="button"
            onClick={ () => onChange( 0 ) }
            type="button"
          >
            { __( 'Remove image', 'melipayamak-otp' ) }
          </button>
        ) }
      </div>
    </div>
  );
}

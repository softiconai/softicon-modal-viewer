<?php
/**
 * Front-end markup for the 3D Model Viewer block.
 *
 * @package SofticonModelViewer
 *
 * @var array $attributes Block attributes.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( empty( $attributes['url'] ) ) {
	return;
}

$softicon_model_viewer_height = isset( $attributes['height'] ) && preg_match( '/^\d+(\.\d+)?(px|vh|rem|em|%)$/', $attributes['height'] ) ? $attributes['height'] : '520px';
$softicon_model_viewer_label  = ! empty( $attributes['arLabel'] ) ? $attributes['arLabel'] : __( 'View in your room', 'softicon-model-viewer' );
$softicon_model_viewer_orbit  = isset( $attributes['cameraOrbit'] ) ? preg_replace( '/[^0-9a-z.%\s-]/i', '', $attributes['cameraOrbit'] ) : '';

$softicon_model_viewer_attrs = array(
	'src'                => esc_url( $attributes['url'] ),
	'alt'                => esc_attr( isset( $attributes['alt'] ) ? $attributes['alt'] : '' ),
	'exposure'           => esc_attr( (string) (float) ( isset( $attributes['exposure'] ) ? $attributes['exposure'] : 1 ) ),
	'shadow-intensity'   => esc_attr( (string) (float) ( isset( $attributes['shadowIntensity'] ) ? $attributes['shadowIntensity'] : 1 ) ),
	'environment-image'  => ( isset( $attributes['environment'] ) && 'legacy' === $attributes['environment'] ) ? 'legacy' : 'neutral',
	'loading'            => 'lazy',
	'interaction-prompt' => empty( $attributes['interactionPrompt'] ) ? 'none' : 'auto',
	'touch-action'       => 'pan-y',
	'style'              => esc_attr( 'height:' . $softicon_model_viewer_height ),
);

if ( ! empty( $attributes['posterUrl'] ) ) {
	$softicon_model_viewer_attrs['poster'] = esc_url( $attributes['posterUrl'] );
}
// a custom environment image lights the model instead of the light style, and can be the background too
$softicon_model_viewer_environment = ! empty( $attributes['environmentImageUrl'] ) && is_string( $attributes['environmentImageUrl'] ) ? esc_url( $attributes['environmentImageUrl'] ) : '';
if ( '' !== $softicon_model_viewer_environment ) {
	$softicon_model_viewer_attrs['environment-image'] = $softicon_model_viewer_environment;
	if ( ! empty( $attributes['skybox'] ) ) {
		$softicon_model_viewer_attrs['skybox-image'] = $softicon_model_viewer_environment;
		// the lengths model-viewer reads (m, cm, mm); anything else is dropped
		$softicon_model_viewer_ground = isset( $attributes['skyboxHeight'] ) && is_string( $attributes['skyboxHeight'] ) ? $attributes['skyboxHeight'] : '';
		if ( preg_match( '/^\d+(\.\d+)?(m|cm|mm)$/D', $softicon_model_viewer_ground ) ) {
			$softicon_model_viewer_attrs['skybox-height'] = esc_attr( $softicon_model_viewer_ground );
		}
	}
}
if ( '' !== trim( $softicon_model_viewer_orbit ) ) {
	$softicon_model_viewer_attrs['camera-orbit'] = esc_attr( trim( $softicon_model_viewer_orbit ) );
}

$softicon_model_viewer_flags = array();
if ( ! empty( $attributes['cameraControls'] ) ) {
	$softicon_model_viewer_flags[] = 'camera-controls';
	if ( isset( $attributes['zoom'] ) && ! $attributes['zoom'] ) {
		$softicon_model_viewer_flags[] = 'disable-zoom';
	}
	if ( isset( $attributes['pan'] ) && ! $attributes['pan'] ) {
		$softicon_model_viewer_flags[] = 'disable-pan';
	}
}
if ( ! empty( $attributes['autoRotate'] ) ) {
	$softicon_model_viewer_flags[] = 'auto-rotate';
	// only when changed, so model-viewer's own defaults (30deg a second, after 3 seconds) stay as they were
	$softicon_model_viewer_speed = isset( $attributes['rotationSpeed'] ) ? min( 360, max( 1, (int) $attributes['rotationSpeed'] ) ) : 30;
	$softicon_model_viewer_delay = isset( $attributes['autoRotateDelay'] ) ? min( 60, max( 0, (float) $attributes['autoRotateDelay'] ) ) : 3;
	if ( 30 !== $softicon_model_viewer_speed ) {
		$softicon_model_viewer_attrs['rotation-per-second'] = $softicon_model_viewer_speed . 'deg';
	}
	if ( 3.0 !== (float) $softicon_model_viewer_delay ) {
		$softicon_model_viewer_attrs['auto-rotate-delay'] = (string) (int) round( $softicon_model_viewer_delay * 1000 );
	}
}
$softicon_model_viewer_qr = '';
if ( ! empty( $attributes['ar'] ) ) {
	$softicon_model_viewer_flags[]           = 'ar';
	$softicon_model_viewer_attrs['ar-modes'] = 'webxr scene-viewer quick-look';
	$softicon_model_viewer_attrs['ar-scale'] = 'fixed';
	// paintings, mirrors and TVs go on a wall; only written when chosen, so older blocks print the same markup
	if ( isset( $attributes['arPlacement'] ) && 'wall' === $attributes['arPlacement'] ) {
		$softicon_model_viewer_attrs['ar-placement'] = 'wall';
	}
	if ( ! isset( $attributes['arQr'] ) || $attributes['arQr'] ) {
		$softicon_model_viewer_qr = softicon_model_viewer_ar_qr_attr();
	}
}

// material variants (colors saved in the model): the one it starts with, and buttons that switch them (built by view.js)
if ( ! empty( $attributes['variantName'] ) ) {
	// exactly as saved in the model, so model-viewer finds it ("Blue  Fabric" keeps both spaces)
	$softicon_model_viewer_attrs['variant-name'] = esc_attr( $attributes['variantName'] );
}
if ( ! empty( $attributes['variantButtons'] ) ) {
	$softicon_model_viewer_attrs['data-variant-buttons'] = esc_attr__( 'Colors and materials', 'softicon-model-viewer' );
}
$softicon_model_viewer_fullscreen = ! empty( $attributes['fullscreen'] );

// the model's own animation: looping autoplay is model-viewer's; view.js plays it once and runs the play/pause button
$softicon_model_viewer_autoplay = ! empty( $attributes['animationAutoplay'] );
$softicon_model_viewer_button   = ! empty( $attributes['animationButton'] );
if ( $softicon_model_viewer_autoplay || $softicon_model_viewer_button ) {
	$softicon_model_viewer_once = isset( $attributes['animationLoop'] ) && ! $attributes['animationLoop'];

	if ( ! empty( $attributes['animationName'] ) ) {
		$softicon_model_viewer_attrs['animation-name'] = esc_attr( $attributes['animationName'] );
	}
	if ( $softicon_model_viewer_once ) {
		$softicon_model_viewer_flags[] = 'data-animation-once';
	}
	if ( $softicon_model_viewer_autoplay ) {
		$softicon_model_viewer_flags[] = $softicon_model_viewer_once ? 'data-animation-autoplay' : 'autoplay';
	}
}

$softicon_model_viewer_html = '';
foreach ( $softicon_model_viewer_attrs as $softicon_model_viewer_name => $softicon_model_viewer_value ) {
	$softicon_model_viewer_html .= ' ' . $softicon_model_viewer_name . '="' . $softicon_model_viewer_value . '"';
}
$softicon_model_viewer_html .= $softicon_model_viewer_flags ? ' ' . implode( ' ', $softicon_model_viewer_flags ) : '';
$softicon_model_viewer_html .= $softicon_model_viewer_qr;
// width, height and depth, drawn by view.js once the model has loaded (includes/dimensions.php)
if ( ! empty( $attributes['dimensions'] ) ) {
	$softicon_model_viewer_html .= softicon_model_viewer_dimensions_attr( isset( $attributes['dimensionUnit'] ) ? $attributes['dimensionUnit'] : 'cm', ! isset( $attributes['dimensionButton'] ) || $attributes['dimensionButton'] );
}

// hotspots, drawn by includes/hotspots.php (shared with the WooCommerce popup)
$softicon_model_viewer_hotspots = softicon_model_viewer_hotspots_html( isset( $attributes['hotspots'] ) ? $attributes['hotspots'] : array(), ! isset( $attributes['hotspotLabels'] ) || (bool) $attributes['hotspotLabels'] );

$softicon_model_viewer_wrapper = get_block_wrapper_attributes( array( 'class' => 'softicon-model-viewer' ) );
?>
<figure <?php echo $softicon_model_viewer_wrapper; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped by get_block_wrapper_attributes(). ?>>
	<model-viewer<?php echo $softicon_model_viewer_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Each value is escaped above. ?>>
		<?php echo $softicon_model_viewer_hotspots; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped in softicon_model_viewer_hotspots_html(). ?>
		<?php if ( $softicon_model_viewer_button ) : ?>
			<button type="button" class="softicon-model-viewer__play" aria-label="<?php esc_attr_e( 'Play animation', 'softicon-model-viewer' ); ?>" data-label-play="<?php esc_attr_e( 'Play animation', 'softicon-model-viewer' ); ?>" data-label-pause="<?php esc_attr_e( 'Pause animation', 'softicon-model-viewer' ); ?>" hidden>
				<svg class="softicon-model-viewer__play-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M8 5.5v13l10.5-6.5L8 5.5z"/></svg>
				<svg class="softicon-model-viewer__pause-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>
			</button>
		<?php endif; ?>
		<?php if ( $softicon_model_viewer_fullscreen ) : ?>
			<?php // shown by view.js where the browser allows full screen (not on iPhone) ?>
			<button type="button" class="softicon-model-viewer__fullscreen" aria-label="<?php esc_attr_e( 'Full screen', 'softicon-model-viewer' ); ?>" data-label-enter="<?php esc_attr_e( 'Full screen', 'softicon-model-viewer' ); ?>" data-label-exit="<?php esc_attr_e( 'Exit full screen', 'softicon-model-viewer' ); ?>" hidden>
				<svg class="softicon-model-viewer__enter-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>
				<svg class="softicon-model-viewer__exit-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>
			</button>
		<?php endif; ?>
		<?php if ( ! empty( $attributes['ar'] ) ) : ?>
			<button type="button" slot="ar-button" class="softicon-model-viewer__ar">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>
				<?php echo esc_html( $softicon_model_viewer_label ); ?>
			</button>
		<?php endif; ?>
	</model-viewer>
	<?php if ( ! empty( $attributes['caption'] ) ) : ?>
		<figcaption class="wp-element-caption"><?php echo wp_kses_post( $attributes['caption'] ); ?></figcaption>
	<?php endif; ?>
</figure>

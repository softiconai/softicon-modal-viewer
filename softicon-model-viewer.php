<?php
/**
 * Plugin Name:       Softicon 3D Model Viewer – Interactive 3D & AR Product Viewer
 * Description:       A block that shows an interactive 3D model (GLB or glTF). Visitors can rotate and zoom it, and place it in their own room with augmented reality on phones.
 * Version:           1.8.0
 * Requires at least: 6.5
 * Requires PHP:      7.4
 * Author:            softiconai
 * Author URI:        https://profiles.wordpress.org/softiconai/
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       softicon-model-viewer
 *
 * @package SofticonModelViewer
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Freemius: an optional usage opt-in only, through the small client in vendor/fs-lite instead of the full SDK.
// It talks only to Freemius (wp.freemius.com, api.freemius.com), and sends nothing about the site before "Allow & Continue".
if ( ! class_exists( 'SofticonModelViewer\fs_lite' ) ) {
	require_once __DIR__ . '/vendor/fs-lite/fs-lite.php';
}

if ( ! function_exists( 'softicon_model_viewer_fs' ) ) {
	/**
	 * The Freemius opt-in client.
	 *
	 * @return SofticonModelViewer\fs_lite
	 */
	function softicon_model_viewer_fs() {
		global $softicon_model_viewer_fs;

		if ( ! isset( $softicon_model_viewer_fs ) ) {
			$softicon_model_viewer_fs = new SofticonModelViewer\fs_lite(
				__FILE__,
				array(
					'id'         => '43821',
					'slug'       => 'softicon-model-viewer',
					'public_key' => 'pk_ebffee48d4cb44435b3e9436f5a96',
					// the plugin's dashboard, where the opt-in card shows; see includes/dashboard.php
					'page'       => 'softicon-model-viewer',
					'icon'       => plugins_url( 'assets/images/icon-128x128.png', __FILE__ ),
				)
			);
		}

		return $softicon_model_viewer_fs;
	}

	softicon_model_viewer_fs();
	do_action( 'softicon_model_viewer_fs_loaded' );
}

// The video tutorial on YouTube, linked from the Plugins screen and the product screen.
const SOFTICON_MODEL_VIEWER_TUTORIAL = 'https://www.youtube.com/watch?v=9WtqRuBFUv8';

// What's new in 1.6 (animations, product gallery, shop button, colors in 3D), linked from the dashboard.
const SOFTICON_MODEL_VIEWER_WHATS_NEW = 'https://www.youtube.com/watch?v=d9PBiN0VYzI';

// What's new in 1.8 (convert STL/OBJ/FBX, make it smaller, wall AR, variation models), linked from the dashboard and the variation field.
const SOFTICON_MODEL_VIEWER_WHATS_NEW_18 = 'https://www.youtube.com/watch?v=E50nTWUahYM';

// The WooCommerce tutorial (model, gallery, shop button, colors), linked from the product screen, the 3D models settings and the dashboard.
const SOFTICON_MODEL_VIEWER_WC_TUTORIAL = 'https://www.youtube.com/watch?v=omqFTzv25oU';

// Our support website, linked from the Plugins screen, the dashboard's Help tab and the block's Help panel.
const SOFTICON_MODEL_VIEWER_WEBSITE = 'https://softiconai.com/';

// Hotspots on the model, for the block and the WooCommerce popup.
require_once __DIR__ . '/includes/hotspots.php';

// The QR code for "View in your room" on computers, for the block and the WooCommerce popup.
require_once __DIR__ . '/includes/ar-qr.php';

// The width, height and depth of the model, for the block and the WooCommerce popup.
require_once __DIR__ . '/includes/dimensions.php';

// A 3D model per WooCommerce product; its hooks only run when WooCommerce does.
require_once __DIR__ . '/includes/woocommerce.php';

// The plugin's dashboard: setup checklist, the opt-in card, help.
require_once __DIR__ . '/includes/dashboard.php';

// Saved 3D models and their shortcode, for the Classic Editor and page builders.
require_once __DIR__ . '/includes/shortcode.php';

/**
 * Registers the bundled model-viewer library and the block.
 */
function softicon_model_viewer_register_block() {
	// the Draco and KTX2 decoders from the plugin folder; a dependency, so every page with the library gets it first
	wp_register_script(
		'softicon-model-viewer-decoders',
		plugins_url( 'assets/js/viewer-decoders.js', __FILE__ ),
		array(),
		'1.5.0',
		array(
			'in_footer' => true,
			'strategy'  => 'defer',
		)
	);

	wp_register_script(
		'softicon-model-viewer-library',
		plugins_url( 'vendor/model-viewer/model-viewer.min.js', __FILE__ ),
		array( 'softicon-model-viewer-decoders' ),
		'4.4.0',
		array(
			'in_footer' => true,
			'strategy'  => 'defer',
		)
	);

	register_block_type( __DIR__ . '/build' );
}
add_action( 'init', 'softicon_model_viewer_register_block' );

/**
 * Turns off the Settings and Styles tabs WordPress adds above the block's own General and Style tabs.
 *
 * @param array $settings Block editor settings.
 * @return array
 */
function softicon_model_viewer_no_inspector_tabs( $settings ) {
	$tabs = isset( $settings['blockInspectorTabs'] ) && is_array( $settings['blockInspectorTabs'] ) ? $settings['blockInspectorTabs'] : array();

	$tabs['softicon/model-viewer']  = false;
	$settings['blockInspectorTabs'] = $tabs;

	return $settings;
}
add_filter( 'block_editor_settings_all', 'softicon_model_viewer_no_inspector_tabs' );

/**
 * Allows GLB and glTF files in the media library, so models can be picked in the block,
 * and HDR files for the block's environment image.
 *
 * WordPress blocks these file types by default and the REST API cannot change that,
 * so this small filter is the only way to let editors upload their models.
 *
 * @param array $mimes Allowed mime types keyed by file extension.
 * @return array
 */
function softicon_model_viewer_upload_mimes( $mimes ) {
	if ( current_user_can( 'upload_files' ) ) {
		$mimes['glb']  = 'model/gltf-binary';
		$mimes['gltf'] = 'model/gltf+json';
		$mimes['hdr']  = 'image/vnd.radiance';
	}

	return $mimes;
}
add_filter( 'upload_mimes', 'softicon_model_viewer_upload_mimes' );

/**
 * Whether an upload starts like a real GLB, glTF or HDR file, so another file renamed to one of them is not let through.
 *
 * @param string $file Full path to the uploaded file.
 * @param string $ext  Lowercase file extension.
 * @return bool
 */
function softicon_model_viewer_file_starts_like( $file, $ext ) {
	if ( ! is_string( $file ) || '' === $file || ! is_readable( $file ) ) {
		return false;
	}
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- the local temporary upload, not a URL.
	$head = file_get_contents( $file, false, null, 0, 512 );
	if ( false === $head || '' === $head ) {
		return false;
	}

	switch ( $ext ) {
		case 'hdr':
			// Radiance RGBE: the first line is "#?RADIANCE" or "#?RGBE"
			return 0 === strncmp( $head, '#?RADIANCE', 10 ) || 0 === strncmp( $head, '#?RGBE', 6 );
		case 'glb':
			// binary glTF: the magic "glTF"
			return 0 === strncmp( $head, 'glTF', 4 );
		case 'gltf':
			// glTF is a JSON object (an optional BOM and spaces before it)
			$head = ltrim( preg_replace( '/^\xEF\xBB\xBF/', '', $head ), " \t\r\n" );
			return '' !== $head && '{' === $head[0] && softicon_model_viewer_gltf_uris_ok( $file );
	}
	return false;
}

/**
 * Whether every buffer and image of an uploaded glTF is embedded or a file next to it.
 *
 * A glTF pointing at a page of the site (such as /wp-admin/) or at another site is refused, so viewing or
 * optimizing it never makes a visitor's or an editor's browser fetch that page.
 *
 * @param string $file Full path to the uploaded file.
 * @return bool
 */
function softicon_model_viewer_gltf_uris_ok( $file ) {
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- the local temporary upload, not a URL.
	$json = json_decode( (string) file_get_contents( $file ), true );
	if ( ! is_array( $json ) ) {
		return false;
	}
	foreach ( array( 'buffers', 'images' ) as $list ) {
		foreach ( isset( $json[ $list ] ) && is_array( $json[ $list ] ) ? $json[ $list ] : array() as $item ) {
			$uri = is_array( $item ) && isset( $item['uri'] ) ? (string) $item['uri'] : '';
			if ( '' === $uri || 0 === stripos( $uri, 'data:' ) ) {
				continue;
			}
			$path = rawurldecode( $uri );
			// a plain file name or sub folder: no scheme, no leading slash, no "..", no backslash
			if ( preg_match( '#^[a-z][a-z0-9+.-]*:#i', $path ) || '/' === $path[0] || false !== strpos( $path, '..' ) || false !== strpos( $path, '\\' ) ) {
				return false;
			}
		}
	}
	return true;
}

/**
 * Confirms the type of GLB, glTF and HDR uploads, which PHP often reports as a generic binary or text file.
 *
 * @param array        $data      File data: ext, type and proper_filename.
 * @param string       $file      Full path to the uploaded file.
 * @param string       $filename  Name of the uploaded file.
 * @param string[]|null $mimes    Allowed mime types keyed by extension.
 * @return array
 */
function softicon_model_viewer_check_filetype( $data, $file, $filename, $mimes ) {
	if ( ! empty( $data['ext'] ) && ! empty( $data['type'] ) ) {
		return $data;
	}

	$types = array(
		'glb'  => 'model/gltf-binary',
		'gltf' => 'model/gltf+json',
		'hdr'  => 'image/vnd.radiance',
	);
	$ext   = strtolower( pathinfo( $filename, PATHINFO_EXTENSION ) );

	// only when the file really starts like one of them: a renamed HTML or PHP file stays refused
	if ( isset( $types[ $ext ] ) && current_user_can( 'upload_files' ) && softicon_model_viewer_file_starts_like( $file, $ext ) ) {
		$data['ext']  = $ext;
		$data['type'] = $types[ $ext ];
	}

	return $data;
}
add_filter( 'wp_check_filetype_and_ext', 'softicon_model_viewer_check_filetype', 10, 4 );

/**
 * Adds a video tutorial, the support website and an email support link under the plugin on the Plugins screen.
 *
 * @param string[] $links Plugin row meta links.
 * @param string   $file  Plugin file path relative to the plugins folder.
 * @return string[]
 */
function softicon_model_viewer_row_meta( $links, $file ) {
	if ( plugin_basename( __FILE__ ) !== $file ) {
		return $links;
	}

	$links[] = sprintf(
		'<a href="%s" target="_blank" rel="noopener noreferrer">%s</a>',
		esc_url( SOFTICON_MODEL_VIEWER_TUTORIAL ),
		esc_html__( 'Video tutorial', 'softicon-model-viewer' )
	);
	$links[] = sprintf(
		'<a href="%s" target="_blank" rel="noopener noreferrer">%s</a>',
		esc_url( SOFTICON_MODEL_VIEWER_WEBSITE ),
		esc_html__( 'Support website', 'softicon-model-viewer' )
	);
	$links[] = sprintf(
		'<a href="%s">%s</a>',
		esc_url( 'mailto:softiconai@gmail.com' ),
		esc_html__( 'Email support', 'softicon-model-viewer' )
	);

	return $links;
}
add_filter( 'plugin_row_meta', 'softicon_model_viewer_row_meta', 10, 2 );

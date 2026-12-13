import { __ } from '@wordpress/i18n';
import { icons } from './icons';
import { icons as shared } from '../vendor/softicon-tools/components/icons';

export const tabs = [
	{ name: 'general', title: __('General', 'softicon-model-viewer'), className: 'general' },
	{ name: 'style', title: __('Style', 'softicon-model-viewer'), className: 'style' }
];

export const ALLOWED_TYPES = ['model/gltf-binary', 'model/gltf+json'];
export const ACCEPT = '.glb,.gltf,model/gltf-binary,model/gltf+json';

// a custom environment image: HDR (allowed by softicon_model_viewer_upload_mimes) or an equirectangular panorama
export const ENVIRONMENT_TYPES = ['image/vnd.radiance', 'image/jpeg', 'image/png', 'image/webp'];

// the tutorial on the SoftIcon YouTube channel (the Plugins screen links it too, from softicon-model-viewer.php)
export const TUTORIAL_URL = 'https://www.youtube.com/watch?v=9WtqRuBFUv8';

// what's new in 1.6 (SOFTICON_MODEL_VIEWER_WHATS_NEW); its animation part starts at 4 s
export const WHATS_NEW_URL = 'https://www.youtube.com/watch?v=d9PBiN0VYzI';

// what's new in 1.8 (SOFTICON_MODEL_VIEWER_WHATS_NEW_18): convert at 14 s, wall at 24 s, make it smaller at 34 s, variations at 44 s
export const WHATS_NEW_18_URL = 'https://www.youtube.com/watch?v=E50nTWUahYM';

// our support website (SOFTICON_MODEL_VIEWER_WEBSITE in softicon-model-viewer.php)
export const WEBSITE_URL = 'https://softiconai.com/';

export const environments = [
	{ label: __('Soft studio', 'softicon-model-viewer'), value: 'neutral', icon: icons.softLight },
	{ label: __('Classic', 'softicon-model-viewer'), value: 'legacy', icon: icons.classicLight }
];

// the units the dimensions show in (the same list as block.json and includes/dimensions.php)
export const dimensionUnits = [
	{ label: __('Centimetres (cm)', 'softicon-model-viewer'), value: 'cm' },
	{ label: __('Millimetres (mm)', 'softicon-model-viewer'), value: 'mm' },
	{ label: __('Metres (m)', 'softicon-model-viewer'), value: 'm' },
	{ label: __('Inches (in)', 'softicon-model-viewer'), value: 'in' },
	{ label: __('Feet and inches (5′ 11″)', 'softicon-model-viewer'), value: 'ft' }
];

// the cards in the Help panel
export const helpCards = [
	{ href: TUTORIAL_URL, label: __('Video tutorial', 'softicon-model-viewer'), icon: shared.video },
	{ href: 'https://wordpress.org/support/plugin/softicon-model-viewer/', label: __('Get support', 'softicon-model-viewer'), icon: shared.support },
	{ href: 'https://wordpress.org/support/plugin/softicon-model-viewer/reviews/#new-post', label: __('Rate Model Viewer', 'softicon-model-viewer'), icon: shared.star },
	{ href: 'https://wordpress.org/plugins/author/softiconai/', label: __('More plugins', 'softicon-model-viewer'), icon: shared.plugins }
];

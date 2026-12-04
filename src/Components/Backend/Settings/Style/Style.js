import { __ } from '@wordpress/i18n';
import { MediaUpload, MediaUploadCheck } from '@wordpress/block-editor';
import { Button, RangeControl, TextControl, __experimentalUnitControl as UnitControl } from '@wordpress/components';
import { FieldHead, Panel, Reset, Tiles, ToggleRow } from '../../../../vendor/softicon-tools/components/Panels';
import { environments, ENVIRONMENT_TYPES } from '../../../../utils/options';

const units = [{ value: 'px', label: 'px', default: 520 }, { value: 'vh', label: 'vh', default: 70 }];
// the lengths model-viewer reads for skybox-height (render.php allows the same)
const groundUnits = [{ value: 'm', label: 'm', default: 1.5, step: 0.01 }, { value: 'cm', label: 'cm', default: 150, step: 1 }, { value: 'mm', label: 'mm', default: 1500, step: 1 }];

const Style = ({ attributes, setAttributes }) => {
	const { height, exposure, shadowIntensity, environment, environmentImageUrl, environmentImageId, skybox, skyboxHeight, cameraOrbit } = attributes;
	const set = key => val => setAttributes({ [key]: val });
	// an HDR file cannot be shown as a picture, so its name shows instead
	const isHdr = /\.hdr$/i.test(environmentImageUrl);

	return <>
		<Panel id='size' title={__('Size', 'softicon-model-viewer')}>
			<div>
				<FieldHead label={__('Height', 'softicon-model-viewer')} action={<Reset onClick={() => setAttributes({ height: '520px' })} disabled={'520px' === height} />} />
				<UnitControl label={__('Height', 'softicon-model-viewer')} hideLabelFromVision value={height} units={units} onChange={val => setAttributes({ height: val || '520px' })} __next40pxDefaultSize />
			</div>
		</Panel>

		<Panel id='lighting' title={__('Lighting', 'softicon-model-viewer')}>
			{!environmentImageUrl && <Tiles label={__('Light style', 'softicon-model-viewer')} value={environment} options={environments} onChange={set('environment')} />}

			<div className='softicon-model-viewer__stack'>
				<FieldHead label={__('Environment image', 'softicon-model-viewer')} tip={__('A 360° HDR or panorama image that lights the model. Free ones: Poly Haven.', 'softicon-model-viewer')} />
				{environmentImageUrl && (isHdr
					? <p className='softicon-model-viewer__note'>{environmentImageUrl.split('/').pop()}</p>
					: <img className='softicon-model-viewer__poster' src={environmentImageUrl} alt='' />)}
				<div className='softicon-model-viewer__buttons'>
					<MediaUploadCheck>
						<MediaUpload allowedTypes={ENVIRONMENT_TYPES} value={environmentImageId} onSelect={media => setAttributes({ environmentImageUrl: media.url, environmentImageId: media.id })}
							render={({ open }) => <Button variant='secondary' onClick={open}>{environmentImageUrl ? __('Replace image', 'softicon-model-viewer') : __('Set image', 'softicon-model-viewer')}</Button>} />
					</MediaUploadCheck>
					{environmentImageUrl && <Button variant='tertiary' isDestructive onClick={() => setAttributes({ environmentImageUrl: '', environmentImageId: undefined })}>{__('Remove', 'softicon-model-viewer')}</Button>}
				</div>
			</div>

			{environmentImageUrl && <ToggleRow label={__('Show it as the background', 'softicon-model-viewer')} tip={__('Visitors see the image around the model, and it turns with the camera.', 'softicon-model-viewer')} checked={skybox} onChange={set('skybox')} />}

			{environmentImageUrl && skybox && <div>
				<FieldHead label={__('Ground height', 'softicon-model-viewer')} tip={__('How high the camera was above the ground when the image was taken, for example 1.5m. The model then stands on the ground of the image. Leave empty for a background far away.', 'softicon-model-viewer')} action={<Reset onClick={() => setAttributes({ skyboxHeight: '' })} disabled={'' === skyboxHeight} />} />
				<UnitControl label={__('Ground height', 'softicon-model-viewer')} hideLabelFromVision placeholder='1.5' value={skyboxHeight} units={groundUnits} onChange={(val, { event } = {}) => {
					// the unit menu on an empty field only picks the unit: no ground until a number is typed
					if ('' === skyboxHeight && 'SELECT' === event?.target?.tagName) return;
					setAttributes({ skyboxHeight: val && /^\d/.test(val) ? val : '' });
				}} min={0} isResetValueOnUnitChange __next40pxDefaultSize />
			</div>}

			<div>
				<FieldHead label={__('Brightness', 'softicon-model-viewer')} action={<Reset onClick={() => setAttributes({ exposure: 1 })} disabled={1 === exposure} />} />
				<RangeControl label={__('Brightness', 'softicon-model-viewer')} hideLabelFromVision value={exposure} onChange={val => setAttributes({ exposure: undefined === val ? 1 : val })} min={0.2} max={2} step={0.05} __nextHasNoMarginBottom />
			</div>

			<div>
				<FieldHead label={__('Shadow', 'softicon-model-viewer')} action={<Reset onClick={() => setAttributes({ shadowIntensity: 1 })} disabled={1 === shadowIntensity} />} />
				<RangeControl label={__('Shadow', 'softicon-model-viewer')} hideLabelFromVision value={shadowIntensity} onChange={val => setAttributes({ shadowIntensity: undefined === val ? 1 : val })} min={0} max={2} step={0.05} __nextHasNoMarginBottom />
			</div>
		</Panel>

		<Panel id='camera' title={__('Camera', 'softicon-model-viewer')}>
			<div>
				<FieldHead label={__('Starting angle', 'softicon-model-viewer')} tip={__('For example: 30deg 75deg 105%. Leave empty for an automatic angle.', 'softicon-model-viewer')} />
				<TextControl label={__('Starting angle', 'softicon-model-viewer')} hideLabelFromVision placeholder='30deg 75deg 105%' value={cameraOrbit} onChange={set('cameraOrbit')} __next40pxDefaultSize __nextHasNoMarginBottom />
			</div>
		</Panel>
	</>;
};

export default Style;

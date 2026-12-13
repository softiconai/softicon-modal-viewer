import { __ } from '@wordpress/i18n';
import { MediaUpload, MediaUploadCheck } from '@wordpress/block-editor';
import { Button, ExternalLink, RangeControl, SelectControl, TextareaControl, TextControl } from '@wordpress/components';
import { FieldHead, HelpCards, Panel, Reset, ToggleRow } from '../../../../vendor/softicon-tools/components/Panels';
import { dimensionUnits, helpCards, WEBSITE_URL, WHATS_NEW_18_URL, WHATS_NEW_URL } from '../../../../utils/options';
import ModelTools from '../../../../utils/model-tools/ModelTools';

const General = ({ attributes, setAttributes, placing, setPlacing, animations, variants }) => {
	const { url, alt, posterUrl, posterId, cameraControls, autoRotate, interactionPrompt, ar, arLabel, arPlacement, hotspots, hotspotLabels, animationAutoplay, animationName, animationLoop, animationButton, arQr, zoom, pan, rotationSpeed, autoRotateDelay, fullscreen, variantName, variantButtons, dimensions, dimensionUnit, dimensionButton } = attributes;
	const set = key => val => setAttributes({ [key]: val });
	// one hotspot changed or removed, the others kept in their order
	const editHotspot = (id, changes) => setAttributes({ hotspots: hotspots.map(h => (h.id === id ? { ...h, ...changes } : h)) });
	const removeHotspot = id => setAttributes({ hotspots: hotspots.filter(h => h.id !== id) });

	return <>
		<Panel id='help' title={__('Help', 'softicon-model-viewer')}>
			<HelpCards cards={helpCards} />
			<p className='softicon-model-viewer__email'>{__('Website:', 'softicon-model-viewer')} <a href={WEBSITE_URL} target='_blank' rel='noopener noreferrer'>softiconai.com</a></p>
			<p className='softicon-model-viewer__email'>{__('Email:', 'softicon-model-viewer')} <a href='mailto:softiconai@gmail.com'>softiconai@gmail.com</a></p>
		</Panel>

		<Panel id='model' title={__('Model', 'softicon-model-viewer')}>
			<MediaUploadCheck>
				<div className='softicon-model-viewer__stack'>
					<FieldHead label={__('Model file', 'softicon-model-viewer')} tip={__('Make it smaller: a lighter copy (compressed shapes, textures up to 2048 px) that opens faster, also in AR; the original stays in the media library. Convert: use an STL, OBJ or FBX file you already have; for an OBJ, choose its .mtl file and texture images with it.', 'softicon-model-viewer')} />
					{/* the same as picking a model in Edit.js */}
					<ModelTools url={url} id={attributes.id} onSelect={media => setAttributes({ url: media.url, id: media.id, alt: alt || media.alt || '' })} />
				</div>
			</MediaUploadCheck>

			<div>
				<FieldHead label={__('Alternative text', 'softicon-model-viewer')} tip={__('Describe the model for people who cannot see it.', 'softicon-model-viewer')} />
				<TextareaControl label={__('Alternative text', 'softicon-model-viewer')} hideLabelFromVision value={alt} onChange={set('alt')} __nextHasNoMarginBottom />
			</div>

			<div className='softicon-model-viewer__stack'>
				<FieldHead label={__('Poster image', 'softicon-model-viewer')} tip={__('Shown while the model loads.', 'softicon-model-viewer')} />
				{posterUrl && <img className='softicon-model-viewer__poster' src={posterUrl} alt='' />}
				<div className='softicon-model-viewer__buttons'>
					<MediaUploadCheck>
						<MediaUpload allowedTypes={['image']} value={posterId} onSelect={media => setAttributes({ posterUrl: media.url, posterId: media.id })}
							render={({ open }) => <Button variant='secondary' onClick={open}>{posterUrl ? __('Replace poster', 'softicon-model-viewer') : __('Set poster', 'softicon-model-viewer')}</Button>} />
					</MediaUploadCheck>
					{posterUrl && <Button variant='tertiary' isDestructive onClick={() => setAttributes({ posterUrl: '', posterId: undefined })}>{__('Remove', 'softicon-model-viewer')}</Button>}
				</div>
			</div>
		</Panel>

		<Panel id='interaction' title={__('Interaction', 'softicon-model-viewer')}>
			<ToggleRow label={__('Let visitors rotate and zoom', 'softicon-model-viewer')} checked={cameraControls} onChange={set('cameraControls')} />

			{cameraControls && <>
				<ToggleRow label={__('Zoom', 'softicon-model-viewer')} tip={__('Off: visitors can turn the model but not zoom in or out.', 'softicon-model-viewer')} checked={zoom} onChange={set('zoom')} />

				<ToggleRow label={__('Move sideways (pan)', 'softicon-model-viewer')} tip={__('Right-drag or two fingers move the model. Off: it stays in the middle.', 'softicon-model-viewer')} checked={pan} onChange={set('pan')} />
			</>}

			<ToggleRow label={__('Rotate automatically', 'softicon-model-viewer')} checked={autoRotate} onChange={set('autoRotate')} />

			{autoRotate && <>
				<div>
					<FieldHead label={__('Rotation speed', 'softicon-model-viewer')} tip={__('Degrees a second.', 'softicon-model-viewer')} action={<Reset onClick={() => setAttributes({ rotationSpeed: 30 })} disabled={30 === rotationSpeed} />} />
					<RangeControl label={__('Rotation speed', 'softicon-model-viewer')} hideLabelFromVision value={rotationSpeed} onChange={val => setAttributes({ rotationSpeed: undefined === val ? 30 : val })} min={5} max={120} step={5} __nextHasNoMarginBottom />
				</div>

				<div>
					<FieldHead label={__('Start rotating after', 'softicon-model-viewer')} tip={__('Seconds, after the model loads or after a visitor lets go of it.', 'softicon-model-viewer')} action={<Reset onClick={() => setAttributes({ autoRotateDelay: 3 })} disabled={3 === autoRotateDelay} />} />
					<RangeControl label={__('Start rotating after', 'softicon-model-viewer')} hideLabelFromVision value={autoRotateDelay} onChange={val => setAttributes({ autoRotateDelay: undefined === val ? 3 : val })} min={0} max={10} step={0.5} __nextHasNoMarginBottom />
				</div>
			</>}

			<ToggleRow label={__('Full screen button', 'softicon-model-viewer')} tip={__('Not on iPhone, where browsers do not allow it.', 'softicon-model-viewer')} checked={fullscreen} onChange={set('fullscreen')} />

			<ToggleRow label={__('Show a hint to drag', 'softicon-model-viewer')} checked={interactionPrompt} onChange={set('interactionPrompt')} />

			<ToggleRow label={__('View in your room (AR)', 'softicon-model-viewer')} tip={__('The button appears on phones and tablets that support augmented reality.', 'softicon-model-viewer')} checked={ar} onChange={set('ar')} />

			{ar && <div>
				<FieldHead label={__('AR button text', 'softicon-model-viewer')} />
				<TextControl label={__('AR button text', 'softicon-model-viewer')} hideLabelFromVision placeholder={__('View in your room', 'softicon-model-viewer')} value={arLabel} onChange={set('arLabel')} __next40pxDefaultSize __nextHasNoMarginBottom />
			</div>}

			{ar && <div>
				<FieldHead label={__('Place it on', 'softicon-model-viewer')} tip={__('Wall: for paintings, mirrors, TVs, clocks and wall lights. Visitors hang it on their own wall, at its real size.', 'softicon-model-viewer')} />
				<SelectControl label={__('Place it on', 'softicon-model-viewer')} hideLabelFromVision value={'wall' === arPlacement ? 'wall' : 'floor'} onChange={set('arPlacement')} options={[
					{ label: __('The floor or a table', 'softicon-model-viewer'), value: 'floor' },
					{ label: __('A wall', 'softicon-model-viewer'), value: 'wall' }
				]} __next40pxDefaultSize __nextHasNoMarginBottom />
				<p className='softicon-model-viewer__note'><ExternalLink href={WHATS_NEW_18_URL + '&t=24s'}>{__('See it in the video', 'softicon-model-viewer')}</ExternalLink></p>
			</div>}

			{ar && <ToggleRow label={__('QR code on computers', 'softicon-model-viewer')} tip={__('On a computer the AR button opens a QR code. Visitors scan it, the page opens on their phone, and one tap places the model in their room.', 'softicon-model-viewer')} checked={arQr} onChange={set('arQr')} />}
		</Panel>

		{url && <Panel id='variants' title={__('Colors & materials', 'softicon-model-viewer')} badge={__('New', 'softicon-model-viewer')}>
			{null === variants && <p className='softicon-model-viewer__note'>{__('Loading the model…', 'softicon-model-viewer')}</p>}

			{variants && !variants.length && <p className='softicon-model-viewer__note'>{__('This model has no material variants. Variants (such as colors or fabrics) are made in the 3D program the model comes from, and saved in the GLB file.', 'softicon-model-viewer')}</p>}

			{!!variants?.length && <>
				<div>
					<FieldHead label={__('Starting variant', 'softicon-model-viewer')} tip={__('The colors or materials the model shows first.', 'softicon-model-viewer')} />
					<SelectControl label={__('Starting variant', 'softicon-model-viewer')} hideLabelFromVision value={variants.includes(variantName) ? variantName : ''}
						options={[{ label: __('As saved in the model', 'softicon-model-viewer'), value: '' }, ...variants.map(name => ({ label: name, value: name }))]}
						onChange={set('variantName')} __next40pxDefaultSize __nextHasNoMarginBottom />
				</div>

				<ToggleRow label={__('Show a button for each', 'softicon-model-viewer')} tip={__('Visitors switch between the variants with buttons at the top of the model.', 'softicon-model-viewer')} checked={variantButtons} onChange={set('variantButtons')} />
			</>}
		</Panel>}

		{url && <Panel id='animation' title={__('Animation', 'softicon-model-viewer')} badge={__('New', 'softicon-model-viewer')}>
			{null === animations && <p className='softicon-model-viewer__note'>{__('Loading the model…', 'softicon-model-viewer')}</p>}

			{animations && !animations.length && <p className='softicon-model-viewer__note'>{__('This model has no animations. Animations are made in the 3D program the model comes from, and saved in the GLB file.', 'softicon-model-viewer')}</p>}

			{!!animations?.length && <>
				{animations.length > 1 && <div>
					<FieldHead label={__('Animation', 'softicon-model-viewer')} tip={__('The animations saved in this model.', 'softicon-model-viewer')} />
					<SelectControl label={__('Animation', 'softicon-model-viewer')} hideLabelFromVision value={animations.includes(animationName) ? animationName : animations[0]}
						options={animations.map(name => ({ label: name, value: name }))} onChange={set('animationName')} __next40pxDefaultSize __nextHasNoMarginBottom />
				</div>}

				<ToggleRow label={__('Play automatically', 'softicon-model-viewer')} checked={animationAutoplay} onChange={set('animationAutoplay')} />

				<ToggleRow label={__('Show a play/pause button', 'softicon-model-viewer')} checked={animationButton} onChange={set('animationButton')} />

				{(animationAutoplay || animationButton) && <ToggleRow label={__('Loop', 'softicon-model-viewer')} tip={__('Off: the animation plays once, then stops.', 'softicon-model-viewer')} checked={animationLoop} onChange={set('animationLoop')} />}
			</>}

			<p className='softicon-model-viewer__note'><ExternalLink href={WHATS_NEW_URL + '&t=4s'}>{__('See animations in the video', 'softicon-model-viewer')}</ExternalLink></p>
		</Panel>}

		<Panel id='hotspots' title={__('Hotspots', 'softicon-model-viewer')}>
			<div className='softicon-model-viewer__stack'>
				<FieldHead label={__('Points on the model', 'softicon-model-viewer')} tip={__('Name the parts of your product. Visitors see a numbered point that turns with the model, and its text opens on click.', 'softicon-model-viewer')} />
				{placing
					? <p className='softicon-model-viewer__placing-help'>{__('Now click on the model where the hotspot goes.', 'softicon-model-viewer')} <Button variant='link' onClick={() => setPlacing(false)}>{__('Cancel', 'softicon-model-viewer')}</Button></p>
					: <Button variant='secondary' icon='plus' onClick={() => setPlacing(true)}>{__('Add hotspot', 'softicon-model-viewer')}</Button>}
			</div>

			{hotspots.map((hotspot, i) => <div key={hotspot.id} className='softicon-model-viewer__hotspot-edit'>
				<FieldHead label={`${i + 1}`} action={<Button variant='tertiary' size='small' isDestructive onClick={() => removeHotspot(hotspot.id)}>{__('Remove', 'softicon-model-viewer')}</Button>} />
				<TextControl label={__('Label', 'softicon-model-viewer')} value={hotspot.label} onChange={val => editHotspot(hotspot.id, { label: val })} __next40pxDefaultSize __nextHasNoMarginBottom />
				<TextareaControl label={__('Text', 'softicon-model-viewer')} help={__('Shown when the point is clicked. Optional.', 'softicon-model-viewer')} value={hotspot.text} rows={2} onChange={val => editHotspot(hotspot.id, { text: val })} __nextHasNoMarginBottom />
			</div>)}

			{!!hotspots.length && <ToggleRow label={__('Always show labels', 'softicon-model-viewer')} tip={__('Off: only the numbers show, and the label opens with the text.', 'softicon-model-viewer')} checked={hotspotLabels} onChange={set('hotspotLabels')} />}
		</Panel>

		<Panel id='dimensions' title={__('Dimensions', 'softicon-model-viewer')} badge={__('New', 'softicon-model-viewer')}>
			<ToggleRow label={__('Show width, height and depth', 'softicon-model-viewer')} tip={__('Lines along the model with its size on each. The sizes are read from the model, so it must be made at its real size, the same size AR places in a room.', 'softicon-model-viewer')} checked={dimensions} onChange={set('dimensions')} />

			{dimensions && <>
				<div>
					<FieldHead label={__('Unit', 'softicon-model-viewer')} />
					<SelectControl label={__('Unit', 'softicon-model-viewer')} hideLabelFromVision value={dimensionUnit} options={dimensionUnits} onChange={set('dimensionUnit')} __next40pxDefaultSize __nextHasNoMarginBottom />
				</div>

				<ToggleRow label={__('Show/hide button', 'softicon-model-viewer')} tip={__('A ruler button on the model lets visitors hide the dimensions and show them again. Off: they always show.', 'softicon-model-viewer')} checked={dimensionButton} onChange={set('dimensionButton')} />
			</>}
		</Panel>
	</>;
};

export default General;

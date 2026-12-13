// "Convert a file (STL, OBJ, FBX)" and "Make it smaller": the same buttons in the block (Edit.js, General.js)
// and in the WooCommerce "3D model" tab (woocommerce/admin.js, through mountModelTools()).
// The heavy work loads only on a click, from the plugin's build folder: three.js for converting, glTF Transform and Draco for making smaller.
import { __, sprintf } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { Button, ExternalLink, FormFileUpload, Spinner } from '@wordpress/components';
import { createRoot, useEffect, useState } from '@wordpress/element';
import { WHATS_NEW_18_URL } from '../options';
import { fileBase, uploadModel } from './upload';
import './model-tools.scss';

// what the file picker shows: the model, and for an OBJ or FBX its .mtl and texture images
const CONVERT_ACCEPT = '.stl,.obj,.fbx,.mtl,.png,.jpg,.jpeg';
// a smaller copy must save at least this much, or the original stays
const MIN_SAVING = 0.1;

// the sizes already known, by file address, so a new model shows its size at once
const sizes = new Map();

export const formatSize = bytes => {
	if (bytes < 1024 * 1024) {
		return sprintf(
			/* translators: %s: a file size in kilobytes */
			__('%s KB', 'softicon-model-viewer'),
			Math.max(1, Math.round(bytes / 1024))
		);
	}
	return sprintf(
		/* translators: %s: a file size in megabytes */
		__('%s MB', 'softicon-model-viewer'),
		(bytes / 1024 / 1024).toFixed(1)
	);
};

// the model's file size: from the media library, or from the server for a model on this site; null while unknown
const useFileSize = (url, id, known) => {
	const [size, setSize] = useState(null);

	useEffect(() => {
		setSize(known || sizes.get(url) || null);
		if (!url || known || sizes.has(url)) {
			return;
		}
		let live = true;
		const sameSite = new URL(url, window.location.href).origin === window.location.origin;
		(id ? apiFetch({ path: `/wp/v2/media/${id}?context=edit&_fields=media_details` }).then(media => media?.media_details?.filesize) : Promise.resolve(0))
			.catch(() => 0)
			.then(bytes => bytes || (sameSite ? fetch(url, { method: 'HEAD', credentials: 'same-origin' }).then(response => Number(response.headers.get('content-length'))) : 0))
			.then(bytes => {
				if (live && bytes > 0) {
					sizes.set(url, bytes);
					setSize(bytes);
				}
			})
			.catch(() => {});
		return () => {
			live = false;
		};
	}, [url, id, known]);

	return size;
};

// the error of a step as a sentence
const errorText = error => {
	switch (error?.code) {
		case 'no-model':
			return __('Choose an STL, OBJ or FBX file.', 'softicon-model-viewer');
		case 'several':
			return __('Choose one model at a time. For an OBJ, choose its .mtl file and texture images with it.', 'softicon-model-viewer');
		case 'empty':
			return __('This file has no shapes to show.', 'softicon-model-viewer');
		case 'read':
			return __('This file could not be read. It may be damaged, or saved in a version this tool does not know.', 'softicon-model-viewer');
		case 'fetch':
			return __('The model could not be loaded. A model on another website may not allow it: upload it to the media library first.', 'softicon-model-viewer');
		case 'meshopt':
			return __('This model is already compressed (Meshopt), so it cannot be made smaller here.', 'softicon-model-viewer');
	}
	// an upload refused by WordPress, or a chunk that did not load
	const message = error?.message || __('unknown error', 'softicon-model-viewer');
	/* translators: %s: the error message */
	return sprintf(__('Something went wrong: %s', 'softicon-model-viewer'), message);
};

/**
 * The buttons and their result.
 *
 * @param {Object}   props
 * @param {string}   props.url      The current model, empty when none.
 * @param {number}   props.id       Its media library ID, when it is from there.
 * @param {number}   props.size     Its size in bytes, when known.
 * @param {Function} props.onSelect Gets the new model in the shape of a media library pick: id, url, alt, filename, filesizeInBytes.
 * @param {boolean}  props.convert  Show "Convert a file".
 * @param {boolean}  props.optimize Show "Make it smaller" (only with a model).
 * @param {Function} props.onDone   Optional: gets the sentence of a finished tool instead of showing it here (where these buttons go away with the new model).
 */
const ModelTools = ({ url, id, size, onSelect, convert = true, optimize = true, onDone }) => {
	const [busy, setBusy] = useState('');
	const [result, setResult] = useState(null);
	const fileSize = useFileSize(url, id, size);

	// runs one tool: its steps show as they go, and its last sentence stays under the buttons
	const run = async (first, work) => {
		setResult(null);
		setBusy(first);
		try {
			const text = await work();
			if (onDone) {
				onDone(text);
			} else {
				setResult({ text });
			}
		} catch (error) {
			setResult({ text: errorText(error), error: true });
		}
		setBusy('');
	};

	const save = async (glb, name) => {
		setBusy(__('Saving to the media library…', 'softicon-model-viewer'));
		const media = await uploadModel(glb, name);
		sizes.set(media.url, media.filesizeInBytes);
		onSelect(media);
		return media;
	};

	const onConvert = event => {
		const files = [...(event.target.files || [])];
		// the same file can be chosen again
		event.target.value = '';
		if (!files.length) {
			return;
		}
		run(__('Converting…', 'softicon-model-viewer'), async () => {
			const { convertFiles } = await import(/* webpackChunkName: "model-convert" */ './convert');
			const { glb, unit, missing } = await convertFiles(files);
			const model = files.find(file => /\.(stl|obj|fbx)$/i.test(file.name));
			const media = await save(glb, fileBase(model.name) + '.glb');
			const notes = [sprintf(
				/* translators: 1: file name, 2: file size */
				__('Done: %1$s (%2$s) is now the model.', 'softicon-model-viewer'), media.filename, formatSize(media.filesizeInBytes))];
			if ('mm' === unit) {
				notes.push(__('It was very large, so it was taken as made in millimetres and scaled to its real size.', 'softicon-model-viewer'));
			} else if ('cm' === unit) {
				notes.push(__('It was very large, so it was taken as made in centimetres and scaled to its real size.', 'softicon-model-viewer'));
			}
			if (missing.length) {
				/* translators: %s: a list of file names */
				notes.push(sprintf(__('Not among the chosen files, so left out: %s. Convert again with them chosen too.', 'softicon-model-viewer'), missing.join(', ')));
			}
			return notes.join(' ');
		});
	};

	const onOptimize = () => run(__('Making it smaller…', 'softicon-model-viewer'), async () => {
		const { optimizeModel } = await import(/* webpackChunkName: "model-optimize" */ './optimize');
		const { glb, before, after } = await optimizeModel(url);
		sizes.set(url, before);
		if (after > before * (1 - MIN_SAVING)) {
			return __('This model is already light: a new copy would save less than 10%, so the original stays.', 'softicon-model-viewer');
		}
		await save(glb, fileBase(url).replace(/-optimized$/, '') + '-optimized.glb');
		return sprintf(
			/* translators: 1: the size before, 2: the size after */
			__('%1$s → %2$s. The smaller copy is now the model; the original stays in the media library.', 'softicon-model-viewer'), formatSize(before), formatSize(after));
	});

	return <div className='softicon-model-viewer-tools'>
		{optimize && url && <div className='softicon-model-viewer-tools__row'>
			<Button variant='secondary' onClick={onOptimize} disabled={!!busy}>{__('Make it smaller', 'softicon-model-viewer')}</Button>
			{fileSize && <span className='softicon-model-viewer-tools__size'>{formatSize(fileSize)}</span>}
		</div>}

		{convert && <FormFileUpload accept={CONVERT_ACCEPT} multiple onChange={onConvert}
			render={({ openFileDialog }) => <Button variant='secondary' onClick={openFileDialog} disabled={!!busy}>{__('Convert a file (STL, OBJ, FBX)', 'softicon-model-viewer')}</Button>} />}

		{busy && <p className='softicon-model-viewer-tools__status' role='status'><Spinner />{busy}</p>}

		{!busy && result && <p className={'softicon-model-viewer-tools__result' + (result.error ? ' is-error' : '')} role={result.error ? 'alert' : 'status'}>{result.text}</p>}

		{(convert || (optimize && url)) && <p className='softicon-model-viewer-tools__video'><ExternalLink href={WHATS_NEW_18_URL + '&t=14s'}>{__('Watch how it works (1 min)', 'softicon-model-viewer')}</ExternalLink></p>}
	</div>;
};

export default ModelTools;

// the same buttons outside the block editor: rendered into node; returns a function that takes the field's new model (or null)
export const mountModelTools = (node, onSelect) => {
	if (!node) {
		return null;
	}
	const root = createRoot(node);
	const render = media => root.render(<ModelTools url={media?.url || ''} id={media?.id} size={media?.filesizeInBytes} onSelect={onSelect} />);
	render({ url: node.dataset.url, id: Number(node.dataset.id) || undefined });
	return render;
};

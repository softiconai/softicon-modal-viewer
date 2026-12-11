import apiFetch from '@wordpress/api-fetch';

// a file's name without its extension, with only letters, digits, dots, dashes and underscores,
// so it fits the upload header and WordPress keeps it as it is
export const fileBase = name => (name || '')
	.split(/[\\/?#]/).filter(Boolean).pop()?.replace(/\.[^.]+$/, '')
	.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '') || 'model';

// uploads a GLB to the media library, which allows GLB files (softicon_model_viewer_upload_mimes() in softicon-model-viewer.php),
// and returns it in the shape a media library pick has, so it is set the same way: id, url, alt, filename, filesizeInBytes
export const uploadModel = async (bytes, name) => {
	const media = await apiFetch({
		path: '/wp/v2/media',
		method: 'POST',
		headers: {
			'Content-Type': 'model/gltf-binary',
			'Content-Disposition': `attachment; filename="${name}"`
		},
		body: new File([bytes], name, { type: 'model/gltf-binary' })
	});

	return {
		id: media.id,
		url: media.source_url,
		alt: media.alt_text || '',
		// WordPress adds -1, -2 … when the name is taken
		filename: media.source_url.split('/').pop() || name,
		filesizeInBytes: media.media_details?.filesize || bytes.byteLength
	};
};

import type {
	IDataObject,
	IDisplayOptions,
	ILoadOptionsFunctions,
	INodeListSearchResult,
	INodeProperties,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

/**
 * Keeps the name `document` from when this was a dropdown holding a plain ID.
 * n8n passes such saved values through unchanged, so old workflows still run.
 */
export function getDocumentField(
	hint: string,
	displayOptions?: IDisplayOptions,
): INodeProperties {
	return {
		displayName: 'Document',
		name: 'document',
		type: 'resourceLocator',
		required: true,
		default: { mode: 'list', value: '' },
		description:
			'The Wauld document to use. Enter its ID, which starts with doc_, to find it and see its name.',
		hint,
		displayOptions,
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				placeholder: 'Enter a document ID, e.g. doc_TqmuS0Sg3',
				typeOptions: {
					searchListMethod: 'searchDocumentById',
					searchable: true,
					searchFilterRequired: true,
				},
			},
			{
				displayName: 'ID',
				name: 'id',
				type: 'string',
				placeholder: 'e.g. doc_TqmuS0Sg3',
			},
		],
	};
}

function getStatusCode(error: unknown): number {
	const { httpCode, statusCode } = (error ?? {}) as IDataObject;
	return Number(httpCode ?? statusCode);
}

export async function searchDocumentById(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const id = filter?.trim();

	if (!id) {
		return { results: [] };
	}

	try {
		const document = (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'wauldApi',
			{
				method: 'POST',
				url: 'https://wauld.com/wauld.DocumentService/GetDocument',
				headers: {
					'Content-Type': 'application/json',
				},
				body: { id },
				json: true,
			},
		)) as IDataObject;

		const name =
			typeof document.name === 'string' && document.name ? document.name : id;

		return { results: [{ name, value: id }] };
	} catch (error) {
		// Wauld answers 403 for IDs that don't exist. Throwing hides n8n's search box,
		// so a mistyped or half-typed ID has to be "no results" instead.
		if ([400, 403, 404].includes(getStatusCode(error))) {
			return { results: [] };
		}

		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

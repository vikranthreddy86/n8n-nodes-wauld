import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';

import {
	NodeConnectionTypes,
	NodeOperationError,
} from 'n8n-workflow';

import { getDocumentField, searchDocumentById } from './shared/document';

export class WauldTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Wauld Trigger',
		name: 'wauldTrigger',
		icon: {
			light: 'file:wauld.svg',
			dark: 'file:wauld.dark.svg',
		},
		group: ['trigger'],
		version: 1,
		subtitle: 'New Credential Issued',
        description: 'Triggers when a new credential is issued',
        eventTriggerDescription: 'Waiting for a new credential to be issued in Wauld',

		defaults: {
			name: 'Wauld Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'wauldApi',
				required: true,
			},
		],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'credential-issued',
			},
		],
		properties: [
			getDocumentField(
				'The workflow will run whenever a credential is issued for this document.',
			),
		],
	};

	methods = {
		listSearch: {
			searchDocumentById,
		},
	};

	webhookMethods = {
		default: {
			async checkExists(
				this: IHookFunctions,
			): Promise<boolean> {
				const webhookData =
					this.getWorkflowStaticData('node');

				return webhookData.webhookId !== undefined;
			},

			async create(
				this: IHookFunctions,
			): Promise<boolean> {
				const webhookUrl =
					this.getNodeWebhookUrl('default');

				if (!webhookUrl) {
					throw new NodeOperationError(
						this.getNode(),
						'Could not determine the n8n webhook URL',
					);
				}

				if (webhookUrl.includes('//localhost')) {
					throw new NodeOperationError(
						this.getNode(),
						'Wauld cannot reach a localhost webhook URL. Configure a publicly accessible n8n webhook URL.',
					);
				}

				const credentials =
					await this.getCredentials('wauldApi');

				const response =
					(await this.helpers.httpRequestWithAuthentication.call(
						this,
						'wauldApi',
						{
							method: 'POST',
							url: 'https://wauld.com/wauld.WebhookService/CreateWebhook',
							headers: {
								'Content-Type': 'application/json',
								'Connect-Protocol-Version': '1',
							},
							body: {
								parent: credentials.accountId,
								url: webhookUrl,
								events: ['CREDENTIAL_ISSUED'],
								name: `n8n Credential Issued - ${this.getNode().id.slice(0, 8)}`,
							},
							json: true,
						},
					)) as IDataObject;

				let webhookId: string | undefined;

				if (typeof response.id === 'string') {
					webhookId = response.id;
				}

				const nestedWebhook = response.webhook;

				if (
					!webhookId &&
					nestedWebhook &&
					typeof nestedWebhook === 'object' &&
					typeof (nestedWebhook as IDataObject).id ===
						'string'
				) {
					webhookId = (nestedWebhook as IDataObject)
						.id as string;
				}

				if (!webhookId) {
					throw new NodeOperationError(
						this.getNode(),
						'Wauld created the webhook but did not return a webhook ID',
					);
				}

				const webhookData =
					this.getWorkflowStaticData('node');

				webhookData.webhookId = webhookId;

				return true;
			},

			async delete(
				this: IHookFunctions,
			): Promise<boolean> {
				const webhookData =
					this.getWorkflowStaticData('node');

				if (webhookData.webhookId === undefined) {
					return true;
				}

				try {
					await this.helpers.httpRequestWithAuthentication.call(
						this,
						'wauldApi',
						{
							method: 'POST',
							url: 'https://wauld.com/wauld.WebhookService/DeleteWebhook',
							headers: {
								'Content-Type': 'application/json',
								'Connect-Protocol-Version': '1',
							},
							body: {
								id: webhookData.webhookId,
							},
							json: true,
						},
					);
				} catch (error) {
					throw new NodeOperationError(
						this.getNode(),
						`Failed to delete Wauld webhook: ${
							error instanceof Error
								? error.message
								: String(error)
						}`,
					);
				}

				delete webhookData.webhookId;

				return true;
			},
		},
	};

	async webhook(
		this: IWebhookFunctions,
	): Promise<IWebhookResponseData> {
		const bodyData = this.getBodyData() as IDataObject;

		const selectedDocument = (
			this.getNodeParameter('document', '', {
				extractValue: true,
			}) as string
		).trim();

		const document = bodyData.document;

		if (!document || typeof document !== 'object') {
			return {};
		}

		const issuedDocumentId = (document as IDataObject).id;

		if (issuedDocumentId !== selectedDocument) {
			return {};
		}

		return {
			workflowData: [
				this.helpers.returnJsonArray([bodyData]),
			],
		};
	}
}
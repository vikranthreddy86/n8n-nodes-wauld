import type { INodeProperties } from 'n8n-workflow';
import { credentialIssueDescription } from './issue';

const showOnlyForCredentials = {
	resource: ['credential'],
};

export const credentialDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForCredentials,
		},
		options: [
			{
				name: 'Issue Credential',
				value: 'issue',
				action: 'Issue a credential',
				description:
					'Issues a new credential using the selected document and recipient details',
				routing: {
					request: {
						method: 'POST',
						url: '/wauld.CredentialService/PublishAdhocCredential',
						body: {
							parent: '={{$parameter.document.trim()}}',
							recipient: {
								name: '={{$parameter.recipientName}}',
								email: '={{$parameter.recipientEmail}}',
							},
							attributes:
								'={{$parameter.attributes.attributeValues || []}}',
							expireTime:
								'={{$parameter.additionalFields.expireTime ? $parameter.additionalFields.expireTime + "Z" : undefined}}',
							// Not added in the UI means the previous default: allowed
							sharable: '={{$parameter.additionalFields.sharable !== false}}',
							linkedIn: '={{$parameter.additionalFields.linkedIn !== false}}',
						},
					},
				},
			},
		],
		default: 'issue',
	},
	...credentialIssueDescription,
];
export function getConfigFields() {
	return [
		{ type: 'textinput', id: 'host', label: 'Address of the Network Controller', width: 6, minLength: 1 },
		{
			type: 'number',
			id: 'systemid',
			label: 'System ID',
			description: 'Shown on the Products page of the Network Controller',
			width: 6,
			default: 1,
			min: 0,
			max: 999999,
		},
		{ type: 'textinput', id: 'username', label: 'Username', width: 6, default: 'admin' },
		{ type: 'secret-text', id: 'password', label: 'Password', width: 6, default: 'admin' },
		{
			type: 'checkbox',
			id: 'polling',
			label: 'Update the list of devices every 5 minutes',
			width: 6,
			default: true,
		},
	]
}

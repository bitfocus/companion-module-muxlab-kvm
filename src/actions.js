const ON_OFF = [
	{ id: '0', label: 'Off' },
	{ id: '1', label: 'On' },
]

const text = (id, label) => ({ type: 'textinput', id, label, useVariables: true })
const onOff = { type: 'dropdown', id: 'onoff', label: 'On/Off', default: '0', choices: ON_OFF }

export function getActions(instance) {
	const { devices } = instance.device
	const deviceDropdown = (id, label, prompt, list) => ({
		type: 'dropdown',
		id,
		label,
		default: '0',
		choices: [{ id: '0', label: prompt }, ...list.map(({ mac, name }) => ({ id: mac, label: name }))],
		// Keeps buttons working until the list of devices has arrived
		allowInvalidValues: true,
	})
	const transmitters = devices.filter(({ isTransmitter }) => isTransmitter)
	const receivers = devices.filter(({ isTransmitter }) => !isTransmitter)
	const transmitter = deviceDropdown('device_tx', 'Transmitter', '(choose a transmitter)', transmitters)
	const receiver = deviceDropdown('device_rx', 'Receiver', '(choose a receiver)', receivers)
	const device = deviceDropdown('device', 'Device', '(choose a device)', devices)
	const transmitterMac = text('device_tx', 'Transmitter (MAC Address)')
	const receiverMac = text('device_rx', 'Receiver (MAC Address)')

	const action = (name, options, run) => ({
		name,
		options,
		callback: async ({ options: values }) => {
			if (instance.device) await run(instance.device, values)
		},
	})
	const connect = (controller, { device_tx, device_rx }) => controller.connect(device_tx, device_rx)
	const disconnect = (controller, { device_rx }) => controller.disconnect(device_rx)
	const reboot = (controller, { device }) => controller.reboot(device)
	const setSwitch =
		(attribute) =>
		(controller, { device, onoff }) =>
			controller.setAttribute(device, attribute, Number(onoff))

	return {
		connect: action('Connect a Device', [transmitter, receiver], connect),
		connect_manual: action('Connect a Device (Manual)', [transmitterMac, receiverMac], connect),
		disconnect: action('Disconnect a Device', [receiver], disconnect),
		disconnect_manual: action('Disconnect a Device (Manual)', [receiverMac], disconnect),
		reboot: action('Reboot a Device', [device], reboot),
		reboot_manual: action('Reboot a Device (Manual)', [text('device', 'Device (MAC Address)')], reboot),
		preset_apply: action('Apply a Preset', [text('preset', 'Preset Number')], (controller, { preset }) =>
			controller.applyPreset(preset),
		),
		preset_save: action('Save to Existing Preset', [text('preset', 'Preset Number')], (controller, { preset }) =>
			controller.savePreset(preset),
		),
		preset_new: action('Save to New Preset', [text('preset_name', 'Preset Name')], (controller, { preset_name }) =>
			controller.createPreset(preset_name),
		),
		device_customname: action(
			'Set Device Custom Name',
			[device, text('custom_name', 'Custom Name')],
			(controller, { device, custom_name }) => controller.setAttribute(device, 'customName', custom_name),
		),
		device_autocompression: action(
			'Set Device Auto Compression On/Off',
			[device, onOff],
			setSwitch('isAutoCompressionOn'),
		),
		device_60fps: action('Set Device 60fps On/Off', [device, onOff], setSwitch('is60fps')),
	}
}

import assert from 'node:assert/strict'
import { once } from 'node:events'
import http from 'node:http'
import { test } from 'node:test'
import { NetworkController } from '../src/controller.js'
import { UpgradeScripts } from '../src/upgrades.js'

const DEVICES = [
	{ mac: 'aa', customName: 'Laptop', modelName: '500770-TX' },
	{ mac: 'bb', customName: 'Projector', modelName: '500770-RX' },
]

async function start(t, answer) {
	const requests = []
	const server = http.createServer(async (request, response) => {
		const body = JSON.parse((await request.toArray()).join(''))
		requests.push(body)
		response.end(JSON.stringify(answer(body)))
	})
	await once(server.listen(0, '127.0.0.1'), 'listening')
	const settled = Promise.withResolvers()
	const logs = []
	const device = new NetworkController(
		{ host: `127.0.0.1:${server.address().port}`, systemId: 4, username: 'admin', password: 'secret', polling: true },
		{
			onStatus: (status, message) => status !== 'connecting' && settled.resolve([status, message]),
			onDevices: () => {},
			onLog: (level, message) => logs.push(`${level}: ${message}`),
		},
	)
	t.after(() => {
		device.destroy()
		server.close()
	})
	return { device, status: await settled.promise, requests, logs }
}

test('lists the devices and connects them', async (t) => {
	const { device, status, requests, logs } = await start(t, ({ p_cmd }) =>
		p_cmd === 'get_devices'
			? { p_rspStatus: 'SUCCESS', p_data: DEVICES }
			: { p_rspStatus: 'SUCCESS', p_data: [{ macRx: 'bb', p_rspStatus: 'FAILED', msg: 'offline' }] },
	)
	assert.equal(status[0], 'ok')
	assert.deepEqual(device.devices, [
		{ mac: 'aa', name: 'Laptop aa', isTransmitter: true },
		{ mac: 'bb', name: 'Projector bb', isTransmitter: false },
	])
	await device.connect('aa', 'bb')
	assert.deepEqual(requests, [
		{ p_targetId: 4, p_cmd: 'get_devices', p_userName: 'admin', p_password: 'secret' },
		{
			p_targetId: 4,
			p_cmd: 'connection',
			p_userName: 'admin',
			p_password: 'secret',
			p_data: [{ macRx: 'bb', macTx: 'aa' }],
		},
	])
	assert.deepEqual(logs, ['warn: connection failed for bb: offline'])
})

test('shows why the controller refuses', async (t) => {
	const { status } = await start(t, () => ({ p_rspStatus: 'FAILED', p_msg: 'Wrong password' }))
	assert.deepEqual(status, ['unknown_warning', 'Wrong password'])
})

test('the password moves to the secrets and the system ID becomes a number', () => {
	const config = { host: 'mnc', username: 'admin', password: 'pw', systemid: '12', polling: true }
	const result = UpgradeScripts[0]({}, { config, secrets: null })
	assert.deepEqual(result.updatedConfig, { host: 'mnc', username: 'admin', systemid: 12, polling: true })
	assert.deepEqual(result.updatedSecrets, { password: 'pw' })
})

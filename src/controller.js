import { isDeepStrictEqual } from 'node:util'
import { InstanceStatus } from '@companion-module/base'

const REQUEST_TIMEOUT = 5000
const RETRY_DELAY = 10_000
const POLL_INTERVAL = 300_000
const DISCONNECTED = '00-00-00-00-00-00'

class RefusedError extends Error {}

/** Protocol: "MuxLab Network Controller (MNC) software version 2.0.4, IP commands" */
export class NetworkController {
	/** @type {{ mac: string, name: string, isTransmitter: boolean }[]} */
	devices = []
	#options
	#events
	#timer
	#abort = new AbortController()

	/**
	 * @param {{ host: string, systemId: number, username: string, password: string, polling: boolean }} options
	 * @param {{ onStatus: Function, onDevices: Function, onLog: Function }} events
	 */
	constructor(options, events) {
		this.#options = options
		this.#events = events
		if (!options.host || !options.username || !options.password) {
			events.onStatus(InstanceStatus.BadConfig, 'Enter the address, username and password')
			return
		}
		events.onStatus(InstanceStatus.Connecting)
		void this.#update()
	}

	destroy() {
		this.#abort.abort()
		clearTimeout(this.#timer)
	}

	connect(transmitter, receiver) {
		return this.#control('connection', { macRx: receiver, macTx: transmitter })
	}

	disconnect(receiver) {
		return this.connect(DISCONNECTED, receiver)
	}

	reboot(device) {
		return this.#control('reboot_devices', { mac: device })
	}

	applyPreset(preset) {
		return this.#control('select_preset', { presetId: preset })
	}

	savePreset(preset) {
		return this.#control('save_preset', { presetId: preset })
	}

	createPreset(name) {
		return this.#control('create_preset', { presetName: name })
	}

	setAttribute(device, attribute, value) {
		return this.#control('update_devices', { mac: device, [attribute]: value })
	}

	async #control(command, data) {
		try {
			const results = await this.#request(command, [data])
			const failed = results.filter((result) => result?.p_rspStatus === 'FAILED')
			for (const { macRx, mac, msg } of failed) {
				this.#events.onLog('warn', `${command} failed for ${macRx ?? mac}${msg ? `: ${msg}` : ''}`)
			}
			if (!failed.length) this.#events.onLog('debug', `${command} succeeded`)
		} catch (err) {
			if (this.#abort.signal.aborted) return
			this.#events.onLog('error', `${command} failed: ${describe(err)}`)
			if (!(err instanceof RefusedError)) this.#failed(err)
		}
	}

	async #update() {
		try {
			const devices = (await this.#request('get_devices')).map(({ mac, customName, modelName }) => ({
				mac,
				name: `${customName ?? ''} ${mac}`.trim(),
				isTransmitter: Boolean(modelName?.includes('-TX')),
			}))
			this.#events.onStatus(InstanceStatus.Ok)
			if (!isDeepStrictEqual(devices, this.devices)) {
				this.devices = devices
				this.#events.onDevices()
			}
			if (this.#options.polling) this.#schedule(POLL_INTERVAL)
		} catch (err) {
			if (!this.#abort.signal.aborted) this.#failed(err)
		}
	}

	#failed(err) {
		const status = err instanceof RefusedError ? InstanceStatus.UnknownWarning : InstanceStatus.ConnectionFailure
		this.#events.onStatus(status, describe(err))
		this.#schedule(RETRY_DELAY)
	}

	#schedule(delay) {
		clearTimeout(this.#timer)
		this.#timer = setTimeout(() => void this.#update(), delay)
	}

	async #request(command, data) {
		const { host, systemId, username, password } = this.#options
		const response = await fetch(`http://${host}/mnc/secure_api.php`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				p_targetId: systemId,
				p_cmd: command,
				p_userName: username,
				p_password: password,
				p_data: data,
			}),
			signal: AbortSignal.any([this.#abort.signal, AbortSignal.timeout(REQUEST_TIMEOUT)]),
		})
		const text = await response.text()
		if (!response.ok) throw new Error(`HTTP ${response.status}`)
		let answer
		try {
			answer = JSON.parse(text)
		} catch {
			throw new RefusedError('The Network Controller sent an unexpected answer')
		}
		this.#abort.signal.throwIfAborted()
		if (answer?.p_rspStatus !== 'SUCCESS') {
			throw new RefusedError(answer?.p_msg || 'The Network Controller refused the request')
		}
		return Array.isArray(answer.p_data) ? answer.p_data : []
	}
}

const describe = (err) =>
	err.name === 'TimeoutError' ? 'The Network Controller does not answer' : (err.cause?.message ?? err.message)

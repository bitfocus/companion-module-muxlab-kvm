import { InstanceBase } from '@companion-module/base'
import { getActions } from './actions.js'
import { getConfigFields } from './config.js'
import { NetworkController } from './controller.js'
import { UpgradeScripts } from './upgrades.js'

export { UpgradeScripts }

export default class MuxlabInstance extends InstanceBase {
	/** @type {NetworkController | undefined} */
	device

	async init(config, _isFirstInit, secrets) {
		await this.configUpdated(config, secrets)
	}

	async configUpdated(config, secrets) {
		await this.destroy()
		this.device = new NetworkController(
			{
				host: config.host,
				systemId: config.systemid,
				username: config.username,
				password: secrets?.password,
				polling: config.polling,
			},
			{
				onStatus: (status, message) => this.updateStatus(status, message),
				onDevices: () => this.setActionDefinitions(getActions(this)),
				onLog: (level, message) => this.log(level, message),
			},
		)
		this.setActionDefinitions(getActions(this))
	}

	async destroy() {
		this.device?.destroy()
		this.device = undefined
	}

	getConfigFields() {
		return getConfigFields()
	}
}

import { storage } from "./storage.js";

export class MetaGame {
	#url;
	#slot;
	#team;
	#password;
	#socket;
	#deathlinkInit = true;
	#slotId;
	#slotIndex;
	#initResolve;
	#initReject;
	#reconnectFalloff;
	#reconnect = true;
	#deathlinkKey;
	#checksToDisplay = new Set();
	#players = [];
	#games = [];
	#dataPackages = new Map();
	items = [];
	tickerQueue = [];
	locations = -4n;
	InvalidPacket = console.error.bind(console);

	constructor(address, slot, password) {
		this.#url = 'wss://' + address;
		this.#slot = slot;
		this.#password = password;
		this.init = new Promise((a, b) => {
			this.#initResolve = a;
			this.#initReject = b;
		});
		this.#createSocket();
	}

	die() {
		this.dead = true;
		if ('string' === typeof this.deathlink) {
			this.#socket?.send(`[{"cmd":"Bounce","data":{"source":${JSON.stringify(this.#slot)},"time":${0|(Date.now()/1e3)}},"tags":${JSON.stringify(this.#deathlinkTags())}}]`);
		}
	}

	win() {
		this.#socket?.send('[{"cmd":"StatusUpdate","status":30}]');
	}

	cmd(cmd) {
		this.#socket?.send(`[{"cmd":"Say","text":"!${cmd}"}]`);
	}

	check(location_id) {
		this.#socket?.send(`[{"cmd":"LocationChecks","locations":[${location_id}]}]`);
		if (!(this.local & (1n << BigInt(location_id)))) {
			this.#checksToDisplay.add(location_id);
		}
	}

	updateDeathlink(to, noRemoteWrite) {
		this.deathlink = to;
		this.#deathlinkInit = false;
		const commands = [{
			cmd: 'ConnectUpdate',
			tags: this.#deathlinkTags()
		}];
		if (!noRemoteWrite) {
			if (this.race) return;
			commands.push({
				cmd: 'Set',
				key: this.#deathlinkKey,
				default: 0,
				want_reply: false,
				operations: [
					{operation: 'replace', value: to}
				]
			});
		}
		this.#socket?.send(JSON.stringify(commands));
	}

	#createSocket() {
		let flag = true;
		const socket = new WebSocket(this.#url);
		socket.onerror = socket.onclose = event => {
			if (this.#socket !== socket) return;
			this.#socket = null;
			if (flag) {
				flag = false;
				if (this.#initResolve) {
					if (this.#url.startsWith('wss') && event.type === 'error') {
						this.#url = this.#url.replace('ws', 'w');
						this.#createSocket();
					} else {
						this.#initReject('Unable to connect');
					}
				} else if (this.#reconnect) {
					setTimeout(() => this.#createSocket(), this.#reconnectFalloff = Math.min(this.#reconnectFalloff * 2, 2e5));
				}
			}
		};
		setTimeout(() => this.#initResolve && (this.#initReject('Connection timed out'), socket.close()), 2e4);
		socket.onmessage = event => JSON.parse(event.data).forEach(packet => this[packet.cmd] && this[packet.cmd](packet));
		this.#socket = socket;
	}

	#deathlinkTags() {
		return 'string' === typeof this.deathlink ? ['DeathLink' + this.deathlink] : [];
	}

	#getDataPackage(slot) {
		const game = this.#games[slot];
		const dp = this.#dataPackages.get(game);
		if (dp instanceof Promise) {
			return dp;
		} else if (dp) {
			return Promise.resolve(dp);
		} else {
			let resolver;
			const promise = new Promise(r => resolver = r);
			promise.resolver = resolver;
			this.#dataPackages.set(game, promise);
			this.#socket?.send(`[{"cmd":"GetDataPackage","games":[${JSON.stringify(game)}]}]`);
			return promise;
		}
	}
	
	RoomInfo(packet) {
		if (packet.password && !this.#password) {
			this.#initReject('Password required');
			return;
		}

		let uuid = storage.getItem('i');
		if (!uuid) {
			uuid = crypto.randomUUID();
			storage.setItem('i', uuid);
		}

		this.#reconnectFalloff = 3e3;
		this.#socket?.send(JSON.stringify([{
			cmd: 'Connect',
			game: 'Archipelaballs',
			name: this.#slot,
			uuid,
			version: {
				class: 'Version',
				major: 0,
				minor: 5,
				build: 1
			},
			items_handling: 7,
			tags: this.#deathlinkTags(),
			password: packet.password ? this.#password : null,
			slot_data: !('local' in this)
		}]));
	}

	ConnectionRefused(packet) {
		this.#reconnect = false;
		this.#initReject(packet.errors?.length ? packet.errors.join(', ').replace(/(?<=\w)[A-Z]/g, c => ' ' + c.toLowerCase()) : 'Server error');
		this.#socket.close();
		this.#socket = null;
	}

	Connected(packet) {
		this.#deathlinkKey = `t${this.#team = packet.team}s${packet.slot}\td`;

		this.RoomUpdate(packet);

		if (packet.slot_data) {
			this.local = packet.slot_data.l ? BigInt('0x' + packet.slot_data.l) * 4n : -1n;
			this.locations &= (1n << BigInt(this.target = packet.slot_data.t)) - 1n;
			this.deathlink = packet.slot_data.d === 1 ? '' : packet.slot_data.d;
		}

		for (const slot in packet.slot_info) {
			this.#games[slot] = packet.slot_info[slot].game;
		}
		
		this.#socket?.send(`[{"cmd":"Set","key":"t${packet.team}s${packet.slot}\\t","default":"${crypto.randomUUID()}","want_reply":true,"operations":[]},{"cmd":"Set","key":"t${packet.team}s${packet.slot}\\td","default":${JSON.stringify(
			this.deathlink)},"want_reply":true,"operations":[]},{"cmd":"Get","keys":["_read_race_mode"]}]`);
	}

	RoomUpdate(packet) {
		if (packet.players) {
			for (const player of packet.players) {
				if (player.team === this.#team) {
					this.#players[player.slot] = player.alias;
					if (player.name === this.#slot) {
						this.#slotIndex = player.slot;
					}
				}
			}
		}

		for (const location_id of packet.checked_locations) {
			this.locations &= ~(1n << BigInt(location_id));
			for (const item of this.items) {
				if (location_id === item.location_id) {
					item.collect();
				}
			}
		}
	}

	SetReply(packet) {
		if (packet.key.endsWith('d')) {
			if (this.deathlink !== packet.value || (this.#deathlinkInit && 'string' === typeof this.deathlink)) {
				this.updateDeathlink(packet.value, true);
			}
		} else {
			if (this.#slotId) {
				if (this.#slotId !== packet.value) {
					this.#reconnect = false;
					this.#socket.close();
					this.#socket = null;
				}
			} else {
				this.#slotId = packet.value;
			}
		}
	}

	Bounced(packet) {
		if ('string' === typeof this.deathlink && packet.tags.includes(this.#deathlinkTags()[0])) {
			this.dead = true;
		}
	}

	ReceivedItems(packet) {
		this.balls = Math.max(this.balls || 0, packet.index + packet.items.length);
		if (this.#initResolve) {
			this.#initResolve(this);
			this.#initResolve = null;
		}
	}

	DataPackage(packet) {
		for (const game in packet.data.games) {
			const data = [], in2i = packet.data.games[game].item_name_to_id;
			for (const item in in2i) {
				data[in2i[item]] = game === 'Hollow Knight' ? item.replace(/_/g, ' ') : item.length > 1 ? item[0].toUpperCase() + item.substr(1) : item;
			}
			this.#dataPackages.get(game).resolver(data);
			this.#dataPackages.set(game, data);
		}
	}

	Retrieved(packet) {
		this.race = packet.keys._read_race_mode;
	}

	async PrintJSON(packet) {
		const [source, sent, item, to, dest, paren1, loc, paren2] = packet.data;
		if (
			paren2?.text === ')' &&
			source.type === 'player_id' && source.text == this.#slotIndex &&
			sent.text === ' sent ' &&
			item.type === 'item_id' &&
			to.text === ' to ' &&
			dest.type === 'player_id' &&
			paren1.text === ' (' &&
			loc.type === 'location_id' && this.#checksToDisplay.has(+loc.text)
		) {
			this.#checksToDisplay.delete(+loc.text);
			const element = document.createElement('ticker-message');
			element.innerText = `${(await this.#getDataPackage(dest.text))[item.text]} \u2794 ${this.#players[dest.text]}`;
			this.tickerQueue.push(element);
		}
	}
}

import { Block } from './block.js';
import { Item } from './item.js';
import { Ball } from './ball.js';

function sleep(ms) {
	return new Promise(r => setTimeout(r, ms));
}

function promiseAnimationFrame() {
	return new Promise(r => requestAnimationFrame(r));
}

let pointerMove, pointerUp, pointerCancel, pointerId;

document.body.addEventListener('pointermove', e => pointerId === e.pointerId && pointerMove(e));
document.body.addEventListener('pointerup', e => pointerId === e.pointerId && pointerUp(e));
document.body.addEventListener('pointercancel', e => pointerId === e.pointerId && pointerCancel(e));

export class Game {
	#meta;
	#field;
	#count;
	#updateCount = true;
	#level;
	#tutorial;
	#blocks = [];
	#balls;
	#launchX = 3.5;
	#launchResolve;
	#launchBar;
	#launchDragStart;
	#fastForward = null;

	constructor(meta) {
		this.#meta = meta;
		meta.items = [];
	}

	#setup() {
		document.getElementById('game')?.remove();
		this.#field = document.importNode(document.querySelector('template').content, true).firstChild;
		document.getElementById('login').parentNode.appendChild(this.#field);
		document.body.classList.add('playing');
		this.#balls = [document.createElement('ap-ball')];
		this.#launchBar = document.createElement('launch-bar');
		this.#balls[0].appendChild(this.#launchBar);
		this.#field.appendChild(this.#balls[0]);
		this.#count = this.#field.querySelector('#count');
		this.#tutorial = this.#field.querySelector('#tutorial');
		this.#runTicker();

		this.#field.querySelector('#touch').addEventListener('pointerdown', event => !event.button && this.#launchResolve && (this.#launchDragStart = [event.pageX, event.pageY], pointerId = event.pointerId));
		pointerMove = event => this.#launchDragStart && this.#launchMove(event.pageX, event.pageY);
		pointerUp = event => this.#launchDragStart && this.#launchRelease(event.pageX, event.pageY);
		pointerCancel = event => this.#launchDragStart && (this.#launchMove(...this.#launchDragStart), this.#launchDragStart = null);
		
		const side = document.getElementById('side');
		document.getElementById('btn_c').addEventListener('click', () => {
			if (this.#fastForward === null) {
				side.classList.toggle('out');
				if (this.#meta.race) {
					for (const input of side.querySelectorAll('input')) {
						input.disabled = true;
					}
				}
				if (document.getElementById('dlt').checked = 'string' === typeof this.#meta.deathlink) {
					document.getElementById('dlg').value = this.#meta.deathlink || '';
				}
			} else {
				this.#fastForward ^= 1;
				document.querySelector('#btn_v>img').style.transition = 'none';
			}
		});
		side.addEventListener('click', event => event.target === side && side.classList.remove('out'));
		document.querySelector('#side .quit').addEventListener('click', () => location.reload());
		document.getElementById('dlt').addEventListener('change', event => this.#meta.updateDeathlink(event.target.checked ? document.getElementById('dlg').value.trim() : 0));
		document.getElementById('dlg').addEventListener('change', event => document.getElementById('dlt').checked && this.#meta.updateDeathlink(event.target.value.trim()));

		setTimeout(_ => this.#tutorial.style.display = 'block', 7e3);
	}

	#launchMove(x, y) {
		const dx = this.#launchDragStart[0] - x;
		const dy = this.#launchDragStart[1] - y;
		const mag = dx*dx + dy*dy;
		if (mag > 99 && dy / Math.abs(dx) < -2e-2) {
			this.#launchBar.style.transform = `rotate(${Math.atan2(dy, dx)}rad) scaleX(${Math.sqrt(mag)}) perspective(1px) rotateY(9deg)`;
			this.#launchBar.style.display = 'block';
			this.#tutorial?.remove();
			this.#tutorial = null;
		} else {
			this.#launchBar.style.display = 'none';
		}
	}

	#launchRelease(x, y) {
		if (this.#launchBar.style.display === 'block') {
			this.#launchBar.style.display = 'none';
			this.#launchResolve(Math.atan2(this.#launchDragStart[1] - y, this.#launchDragStart[0] - x));
			this.#launchResolve = null;
		}
		this.#launchDragStart = null;
	}

	async #nextLayer() {
		this.#meta.items = this.#meta.items.filter(item => !item.dead);
		document.querySelector('#level>*').innerText = ++this.#level;
		const shadow = document.getElementById('shadow');
		shadow.style.display = 'block';
		const itemX = 0|(Math.random() * 7);
		const p = Math.random() / 2 + .25;
		let flag = true;
		for (let i = 0; i < 7; i++) {
			if ((Math.random() > p || this.#level === 1) && i !== itemX) {
				this.#blocks.push(new Block(this.#level * Math.ceil(1.5 * Math.random()), i));
				flag = false;
			}
		}
		if (flag) {
			this.#blocks.push(new Block(this.#level, (itemX + 1 + (0|(Math.random() * 6))) % 7));
		}
		if (this.#meta.locations & (1n << BigInt(this.#level))) {
			this.#meta.items.push(new Item(this.#level, itemX, this.#meta.local & (1n << BigInt(this.#level))));
		}
		await promiseAnimationFrame();
		await promiseAnimationFrame();
		for (const block of this.#blocks) {
			block.down();
		}
		for (const item of this.#meta.items) {
			item.down();
		}
		await sleep(1e3);
		shadow.style.display = 'none';

		if (this.#level === this.#meta.target) {
			this.#meta.win();
			document.getElementById('win').classList.add('open');
			document.querySelector('#win>.quit').addEventListener('click', () => location.reload());
			let cont, collect = document.getElementById('collect'), release = document.getElementById('release'), cmd = event => event.target.classList.contains('disabled') || this.#meta.cmd(event.target.id, event.target.classList.add('disabled'));
			document.getElementById('cont')[this.#blocks.some(b => b.atBtm()) ? 'remove' : 'addEventListener']('click', () => cont = true);
			collect.addEventListener('click', cmd);
			release.addEventListener('click', cmd);
			while (!cont) {
				await promiseAnimationFrame();
				if (!this.#meta.locations) release.classList.add('disabled');
				if (this.#meta.balls === this.#meta.target - 1) collect.classList.add('disabled');
			}
			document.getElementById('win').remove();
		}
	}

	async #runTicker() {
		const levelDisplay = document.getElementById('level');
		while (this.#field.parentNode) {
			if (this.#meta.tickerQueue.length) {
				levelDisplay.classList.add('retracted');
				while (this.#meta.tickerQueue.length) {
					const [message] = this.#meta.tickerQueue.splice(0, 1);
					levelDisplay.parentNode.appendChild(message);
					await promiseAnimationFrame();
					await promiseAnimationFrame();
					message.classList.add('up');
					await sleep(1500);
					if (message.offsetWidth > message.parentNode.offsetWidth) {
						const left = message.parentNode.offsetWidth - message.offsetWidth;
						const time = -left / message.parentNode.offsetWidth * 3e3;
						message.animate(
							{
								left: [0, left + 'px', left + 'px'],
								easing: ['linear']
							},
							{
								duration: time * 2,
								iterations: 1
							}
						);
						await sleep(time);
						message.style.left = left + 'px';
					}
					await sleep(1e3);
					message.classList.remove('up');
					setTimeout(() => message.remove(), 500);
					if (this.#meta.tickerQueue.length) {
						await sleep(500);
					}
				}
				levelDisplay.classList.remove('retracted');
				await sleep(500);
			} else {
				await promiseAnimationFrame();
			}
		}
	}

	#getLaunchAngle() {
		return new Promise(r => this.#launchResolve = r);
	}

	async play() {
		this.#setup();
		this.#awaitDeath();
		this.#level = 0;
		if (this.#meta.locations && !(this.#meta.locations & 1048575n)) {
			while (!(this.#meta.locations & (1n << BigInt(10 + this.#level)))) this.#level++;
			this.#level -= this.#level % 10 + 1;
		}
		const button = document.getElementById('btn_v');
		while (true) {
			await this.#nextLayer();
			if (this.#blocks.some(b => b.atBtm())) {
				break;
			}
			const angle = await this.#getLaunchAngle(), balls = [];
			this.#updateCount = false;
			while (this.#balls.length < this.#meta.balls) {
				const ball = document.createElement('ap-ball');
				ball.style.setProperty('--x', this.#launchX);
				this.#field.appendChild(ball);
				this.#balls.push(ball);
			}
			this.#fastForward = 0;
			button.classList.add('ff');
			let allFired = false, time = 0, rtime = 0, startTime = performance.now(), slideFlag = false, landX;
			while (balls.length < this.#balls.length || balls.some(b => !b.done)) {
				if (this.#meta.dead) return;
				const loopStart = performance.now();
				const targetTime = loopStart - startTime;
				if (targetTime > time + 1e3) {
					startTime = performance.now() - time;
				} else while (targetTime > time) {
					for (let i = 0; i < (this.#fastForward ? 8 + (0|(this.#meta.balls/25)) : 1) && performance.now() - loopStart < 20; i++) {
						if (balls.length < this.#balls.length && rtime > 100 * balls.length) {
							balls.push(new Ball(this.#balls[balls.length], this.#launchX, angle));
							this.#count.innerText = this.#balls.length - balls.length || '';
						}
						for (const ball of balls) {
							ball.tick(this.#blocks, this.#fastForward);
							if (ball.done) {
								if (!landX) {
									landX = ball.x;
								} else if (ball.x !== landX) {
									ball.x = landX;
									ball.updatePosition();
									slideFlag = true;
								}
							}
						}
						for (const item of this.#meta.items) {
							item.hit(balls, this.#meta);
						}
						rtime += 8;
					}
					time += 8;
				}
				await promiseAnimationFrame();
			}
			this.#count.style.setProperty('--x', this.#launchX = landX);
			this.#count.classList[landX > 5 ? 'add' : 'remove']('flip');
			this.#updateCount = true;
			this.#fastForward = null;
			button.classList.remove('ff');
			document.querySelector('#btn_v>img').style.transition = null;
			if (slideFlag) await sleep(500);
			for (const ball of this.#balls) {
				ball.classList.remove('returning');
			}
		}
		
		for (const block of this.#blocks) {
			if (block.atBtm()) {
				block.finalDrop();
			}
		}
		
		document.querySelector('#loss>b').innerHTML = 'Game<br>over';
		this.#meta.die();
	}

	async #awaitDeath() {
		this.#meta.dead = false;

		while (!this.#meta.dead || this.#level === this.#meta.target) {
			if (this.#updateCount) {
				this.#count.innerText = this.#meta.balls;
			}
			await promiseAnimationFrame();
		}

		this.#launchResolve = null;
		document.getElementById('loss').classList.add('open');
		document.getElementById('retry').addEventListener('click', () => new Game(this.#meta).play());
		document.querySelector('#loss>.quit').addEventListener('click', () => location.reload());
	}
}

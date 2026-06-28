import { storage } from "./storage.js";
import { MetaGame } from "./metagame.js";
import { Game } from "./game.js";

function onWindowSizeChange() {
	document.body.style.setProperty('--tile-size', (innerWidth > innerHeight ? innerHeight / 14 : Math.min(innerWidth / 7, innerHeight / 11)) + 'px');
	document.body.classList[innerWidth > innerHeight ? 'add' : 'remove']('outlined');
}

addEventListener('resize', onWindowSizeChange);

function red(id) {
	const element = document.getElementById(id);
	element.classList.add('red');
	setTimeout(() => element.classList.remove('red'), 400);
}

const play = document.getElementById('play');
play.addEventListener('click', () => {
	if (play.classList.contains('disabled')) return;

	let host = document.getElementById('host').value.trim();
	if (host.includes('://')) {
		red('host');
		return;
	} else if (!host.includes(':')) {
		host += ':38281';
	}
	try {
		new URL('ws://' + host);
	} catch {
		red('host');
		return;
	}

	const slot = document.getElementById('slot').value.trim();
	if (!slot) {
		red('slot');
		return;
	}

	storage.setItem('host', host);
	storage.setItem('slot', slot);

	const pw = document.getElementById('pw').value;
	
	play.classList.add('disabled');
	new MetaGame(host, slot, pw).init.then(mg => new Game(mg).play()).catch(err => {
		play.classList.remove('disabled');
		document.getElementById('err').innerText = err;
	});
});

addEventListener('DOMContentLoaded', () => {
	document.getElementById('host').value = storage.getItem('host') || '';
	document.getElementById('slot').value = storage.getItem('slot') || '';
	onWindowSizeChange();
	document.querySelector('h1').remove();
	if (location.search) {
		for (const param of location.search.substr(1).split('&')) {
			const i = param.indexOf('=');
			const e = document.getElementById(param.substr(0, i));
			if (e) {
				e.value = decodeURIComponent(param.substr(i + 1));
				requestAnimationFrame(() => play.click());
			}
		}
	}
});

addEventListener('beforeinstallprompt', event => {
	const pwa = document.getElementById('pwa');
	pwa.style.display = 'block';
	pwa.addEventListener('click', () => event.prompt());
	event.preventDefault();
});

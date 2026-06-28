export class Block {
	#element;
	#health;
	y = 0;

	constructor(value, x) {
		this.#health = value;
		this.x = x;
		this.#element = document.createElement('ap-block');
		this.#element.innerText = value;
		document.getElementById('game').appendChild(this.#element);
		this.#element.style.left = `calc(var(--tile-size) * ${x})`;
		this.#setColour();
	}

	#setColour() {
		const t = (this.#health / 3 + Math.log(this.#health)) / 10;
		this.#element.style.setProperty('--b', `var(--ap-colour-${(t|0)%6})`);
		this.#element.style.setProperty('--a', `var(--ap-colour-${((t|0)+1)%6})`);
		this.#element.style.setProperty('--t', t * 100 % 100 + '%');
	}

	down() {
		this.#element.style.top = `calc(var(--tile-size) * ${++this.y+1})`;
	}

	hit() {
		if (--this.#health) {
			this.#element.innerText = this.#health;
			this.#setColour();
		} else {
			this.#element.classList.add('destroyed');
			this.#element.firstChild.remove();
			setTimeout(() => this.#element.remove(), 1e3);
			return true;
		}
	}

	atBtm() {
		return this.y > 7;
	}

	finalDrop() {
		this.#element.style.marginTop = 'calc(var(--tile-size) / 6)'
	}
}

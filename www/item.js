export class Item {
	#local;
	#elements;
	y = 0;

	constructor(location_id, x, local) {
		this.location_id = location_id;
		this.x = x;
		this.#local = !!local;

		if (local) {
			const element = document.createElement('ap-ball');
			element.classList.add('item');
			element.style.setProperty('--x', x);
			this.#elements = [element];
		} else {
			this.#elements = [];
			for (let i = 0; i < 6; i++) {
				const element = document.createElement('ap-ball');
				element.classList.add('item-part');
				element.style.backgroundColor = `var(--ap-colour-${i})`;
				const angle = ~-i * 1.0472;
				element.style.setProperty('--x', x + .5 + Math.round(Math.sin(angle) * 1e3) / 5e3);
				element.style.setProperty('--y', .5 - Math.cos(angle) / 5);
				this.#elements.push(element);
			}
		}

		for (const element of this.#elements) {
			document.getElementById('game').appendChild(element);
		}
	}
	
	down() {
		this.y++;
		for (const element of this.#elements) {
			element.style.top = `calc(var(--tile-size) * ${this.y+1})`;
		}
		if (this.y > 7) {
			this.collect();
		}
	}

	collect() {
		if (!this.dead) {
			this.dead = true;
			this.#remove();
			for (const element of this.#elements) {
				element.style.opacity = 0;
			}
		}
	}

	hit(balls, meta) {
		if (!this.dead) {
			for (const ball of balls) {
				const dx = this.x + .5 - ball.x, dy = this.y + .5 - ball.y;
				if (dx * dx + dy * dy < .2) {
					this.dead = true;
					meta.check(this.location_id);
					if (this.#local) {
						meta.balls++;
						this.#elements[0].style.boxShadow = 'none';
						this.#elements[0].style.top = `calc(var(--tile-size) * ${this.y + 12})`;
					} else {
						for (const element of this.#elements) {
							const x = +element.style.getPropertyValue('--x'), y = +element.style.getPropertyValue('--y');
							element.style.setProperty('--x', x + (Math.random() * 2 - 1 + Math.sign(x % 1 - .5)) * 2);
							element.animate(
								{
									'--y': [y, y + 9],
									easing: [`cubic-bezier(0.5, ${(y - 1) * .75 + Math.random() / 8}, 0.5, 1)`]
								},
								{
									duration: 1100,
									iterations: 1
								}
							);
						}
					}
					this.#remove();
					break;
				}
			}
		}
	}

	#remove() {
		setTimeout(() => {
			for (const element of this.#elements) {
				element.remove();
			}
		}, 1e3);
	}
}

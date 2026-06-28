export class Ball {
	#element;

	constructor(element, x, angle) {
		this.#element = element;
		this.x = x;
		this.y = 9 - 1/8;
		this.dx = Math.cos(angle);
		this.dy = Math.sin(angle);
	}

	updatePosition() {
		this.#element.style.setProperty('--x', this.x);
		this.#element.style.setProperty('--y', this.y + 1);
	}

	tick(blocks, ff) {
		if (this.done) return;

		let distanceToCover = 1/8;
		while (distanceToCover > 0) {
			let closestThingDistance = distanceToCover, closestThing;

			const testAgainstPoint = (x, y, target) => {
				const fx = this.x - x, fy = this.y - y;
				const b = 2 * (fx * this.dx + fy * this.dy);
				const c = fx * fx + fy * fy - 1/8/8;
				const d = b * b - 4 * c;
				if (d < 0) return;
				const t = -(b + Math.sqrt(d)) / 2;
				if (t >= 0 && t < closestThingDistance) {
					closestThingDistance = t;
					closestThing = [
						(this.x + this.dx * t - x) * 8,
						(this.y + this.dy * t - y) * 8,
						target
					];
					return true;
				}
			};

			if (this.dx > 0) {
				const wallDistance = ((7 - 1/8) - this.x) / this.dx;
				if (wallDistance < closestThingDistance) {
					closestThingDistance = wallDistance;
					closestThing = [1, 0];
				}
			} else if (this.dx < 0) {
				const wallDistance = (this.x - 1/8) / -this.dx;
				if (wallDistance < closestThingDistance) {
					closestThingDistance = wallDistance;
					closestThing = [1, 0];
				}
			}
			if (this.dy > 0) {
				const wallDistance = ((9 - 1/8) - this.y) / this.dy;
				if (wallDistance < closestThingDistance) {
					closestThingDistance = wallDistance;
					closestThing = [0, 0, -1];
				}
			} else if (this.dy < 0) {
				const wallDistance = (this.y - 1/8) / -this.dy;
				if (wallDistance < closestThingDistance) {
					closestThingDistance = wallDistance;
					closestThing = [0, 1];
				}
			}

			for (let i = 0; i < blocks.length; i++) {
				const {x, y} = blocks[i];
				if (this.dx > 0 && this.x < x + (1/12 - 1/8)) {
					const blockDistance = (x + (1/12 - 1/8) - this.x) / this.dx;
					if (blockDistance < closestThingDistance) {
						const hitY = this.y + this.dy * blockDistance;
						if (hitY > y + 1/12 && hitY < y + (1 - 1/12)) {
							closestThingDistance = blockDistance;
							closestThing = [1, 0, i];
						}
					}
				} else if (this.dx < 0 && this.x > x + (1 - 1/12 + 1/8)) {
					const blockDistance = (this.x - (x + (1 - 1/12 + 1/8))) / -this.dx;
					if (blockDistance < closestThingDistance) {
						const hitY = this.y + this.dy * blockDistance;
						if (hitY > y + 1/12 && hitY < y + (1 - 1/12)) {
							closestThingDistance = blockDistance;
							closestThing = [1, 0, i];
						}
					}
				}
				if (this.dy > 0 && this.y < y + (1/12 - 1/8)) {
					const blockDistance = (y + (1/12 - 1/8) - this.y) / this.dy;
					if (blockDistance < closestThingDistance) {
						const hitX = this.x + this.dx * blockDistance;
						if (hitX > x + 1/12 && hitX < x + (1 - 1/12)) {
							closestThingDistance = blockDistance;
							closestThing = [0, 1, i];
						}
					}
				} else if (this.dy < 0 && this.y > y + (1 - 1/12 + 1/8)) {
					const blockDistance = (this.y - (y + (1 - 1/12 + 1/8))) / -this.dy;
					if (blockDistance < closestThingDistance) {
						const hitX = this.x + this.dx * blockDistance;
						if (hitX > x + 1/12 && hitX < x + (1 - 1/12)) {
							closestThingDistance = blockDistance;
							closestThing = [0, 1, i];
						}
					}
				}
				testAgainstPoint(x + 1/12, y + 1/12, i) || testAgainstPoint(x + (1 - 1/12), y + 1/12, i) || testAgainstPoint(x + 1/12, y + (1 - 1/12), i) || testAgainstPoint(x + (1 - 1/12), y + (1 - 1/12), i);
			}

			distanceToCover -= closestThingDistance;
			this.x += this.dx * closestThingDistance;
			this.y += this.dy * closestThingDistance;
			if (closestThing) {
				const [nx, ny, target] = closestThing;
				const dot = nx * this.dx + ny * this.dy;
				if (target < 0) {
					this.done = true;
					if (!ff) {
						this.#element.classList.add('returning');
					}
					if (this.x < 1/8) this.x = 1/8;
					else if (this.x > 7 - 1/8) this.x = 7 - 1/8;
					break;
				} else if (blocks[target]?.hit()) {
					blocks.splice(target, 1);
				}
				this.dx = this.dx - 2 * nx * dot;
				this.dy = this.dy - 2 * ny * dot;
				if (Math.abs(this.dy) < 1e-2) {
					this.dy = 1e-2;
					this.dx = Math.sign(this.dx) * .99995;
				}
			}
		}
		this.updatePosition();
	}
}

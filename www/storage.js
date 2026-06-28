export let storage = {getItem: () => {}, setItem: () => {}};
try {
	storage = self.localStorage;
} catch {}

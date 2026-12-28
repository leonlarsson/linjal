/** Runtime state that has to outlive a hot reload in development. */
export const keepOnHotReload = <T>(key: string, create: () => T): T => {
	if (!import.meta.hot) {
		return create();
	}

	const shelf = globalThis as { __keptOnHotReload?: Map<string, unknown> };
	shelf.__keptOnHotReload ??= new Map();

	if (!shelf.__keptOnHotReload.has(key)) {
		shelf.__keptOnHotReload.set(key, create());
	}

	return shelf.__keptOnHotReload.get(key) as T;
};

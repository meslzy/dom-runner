import { sendMessage } from "@/lib/messaging";
import { isValidVarName, type Runner, type RunRecord, runners as runnersItem, runStatus } from "@/lib/storage";
import { matchesUrl } from "@/lib/url";
import { isVisible } from "@/lib/visibility";

interface RunnerState {
	runner: Runner;
	active: boolean;
}

function conditionsMet(runner: Runner): boolean {
	if (runner.enabled === false) {
		return false;
	}

	if (runner.elements.length === 0) {
		return false;
	}

	if (!matchesUrl(runner.urls, location.href)) {
		return false;
	}

	return runner.elements.every((el) => {
		const condition = el.condition ?? "exists";

		if (condition === "none") {
			return true;
		}

		const node = document.querySelector(el.selector);

		if (condition === "visible") {
			return node != null && isVisible(node);
		}

		return node != null;
	});
}

async function setStatus(id: string, record: RunRecord): Promise<void> {
	const current = await runStatus.getValue();
	await runStatus.setValue({
		...current,
		[id]: record,
	});
}

function buildVars(runner: Runner): string {
	return runner.elements
		.filter((el) => el.name && isValidVarName(el.name))
		.map((el) => `const ${el.name} = document.querySelector(${JSON.stringify(el.selector)});`)
		.join("\n");
}

function runScript(runner: Runner): void {
	if (runner.script.trim() === "") {
		return;
	}

	const id = JSON.stringify(runner.id);
	const vars = buildVars(runner);
	sendMessage(
		"execute",
		`
(() => {
	const reg = (window.__DOM_RUNNER__ = window.__DOM_RUNNER__ || { cleanups: {} });
	const cleanup = (() => {
${vars}
${runner.script}
	})();
	if (typeof cleanup === "function") reg.cleanups[${id}] = cleanup;
})();
`,
	)
		.then((result) => {
			setStatus(runner.id, {
				state: result.ok ? "ok" : "error",
				error: result.ok ? undefined : result.error,
				at: Date.now(),
			});
		})
		.catch(() => {});
}

function runCleanup(runner: Runner): void {
	const id = JSON.stringify(runner.id);
	sendMessage(
		"execute",
		`
(() => {
	const reg = window.__DOM_RUNNER__;
	const cleanup = reg && reg.cleanups[${id}];
	if (cleanup) {
		try {
			cleanup();
		} catch (error) {
			console.error("DOM Runner: cleanup error", error);
		}
		delete reg.cleanups[${id}];
	}
})();
`,
	).catch(() => {});
}

function applyCss(runner: Runner): void {
	if (!runner.css || runner.css.trim() === "") {
		return;
	}

	sendMessage("insertCss", runner.css).catch(() => {});
}

function clearCss(runner: Runner): void {
	if (!runner.css || runner.css.trim() === "") {
		return;
	}

	sendMessage("removeCss", runner.css).catch(() => {});
}

function activate(runner: Runner): void {
	runScript(runner);
	applyCss(runner);
}

function deactivate(runner: Runner): void {
	runCleanup(runner);
	clearCss(runner);
}

function watchPage(onChange: () => void): () => void {
	const observer = new MutationObserver(onChange);

	observer.observe(document.documentElement, {
		childList: true,
		subtree: true,
		attributes: true,
	});

	window.addEventListener("scroll", onChange, {
		capture: true,
		passive: true,
	});
	window.addEventListener("resize", onChange);
	window.addEventListener("popstate", onChange);
	window.addEventListener("hashchange", onChange);

	const originalPushState = history.pushState;
	const originalReplaceState = history.replaceState;

	history.pushState = function pushState(...args) {
		originalPushState.apply(this, args);
		onChange();
	};
	history.replaceState = function replaceState(...args) {
		originalReplaceState.apply(this, args);
		onChange();
	};

	return () => {
		observer.disconnect();
		window.removeEventListener("scroll", onChange, {
			capture: true,
		});
		window.removeEventListener("resize", onChange);
		window.removeEventListener("popstate", onChange);
		window.removeEventListener("hashchange", onChange);
		history.pushState = originalPushState;
		history.replaceState = originalReplaceState;
	};
}

export function startEngine(): () => void {
	let states: RunnerState[] = [];

	const evaluate = () => {
		for (const state of states) {
			const met = conditionsMet(state.runner);

			if (met && !state.active) {
				state.active = true;
				activate(state.runner);
			} else if (!met && state.active) {
				state.active = false;
				deactivate(state.runner);
			}
		}
	};

	let scheduled = false;
	const schedule = () => {
		if (scheduled) {
			return;
		}

		scheduled = true;
		requestAnimationFrame(() => {
			scheduled = false;
			evaluate();
		});
	};

	const teardown = () => {
		for (const state of states) {
			if (state.active) {
				state.active = false;
				deactivate(state.runner);
			}
		}
	};

	const load = async () => {
		const list = await runnersItem.getValue();
		const previous = new Map(
			states.map((state) => [
				state.runner.id,
				state,
			]),
		);

		for (const state of states) {
			const updated = list.find((runner) => runner.id === state.runner.id);
			const changed = !updated || JSON.stringify(updated) !== JSON.stringify(state.runner);

			if (state.active && changed) {
				state.active = false;
				deactivate(state.runner);
			}
		}

		states = list.map((runner) => ({
			runner,
			active: previous.get(runner.id)?.active ?? false,
		}));

		evaluate();
	};

	const unwatchPage = watchPage(schedule);
	const unwatchRunners = runnersItem.watch(() => load());
	load();

	return () => {
		unwatchPage();
		unwatchRunners();
		teardown();
	};
}

import { storage } from "#imports";

export type Condition = "exists" | "visible" | "none";

export interface RunnerElement {
	selector: string;
	condition?: Condition;
	name?: string;
}

export interface Runner {
	id: string;
	name: string;
	enabled: boolean;
	urls?: string[];
	elements: RunnerElement[];
	script: string;
	css?: string;
}

export interface RunRecord {
	state: "ok" | "error";
	error?: string;
	at: number;
}

export function isValidVarName(name: string): boolean {
	return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name);
}

export function nextVarName(elements: RunnerElement[]): string {
	const used = new Set(elements.map((el) => el.name).filter(Boolean));

	let n = 1;

	while (used.has(`var${n}`)) {
		n++;
	}

	return `var${n}`;
}

export const DEFAULT_CODE = `/* Applied while all element conditions are met. */
`;

export const draftRunners = storage.defineItem<Record<string, Runner>>("local:draftRunners", {
	fallback: {},
});

export async function getDraft(tabId: number): Promise<Runner | null> {
	const all = await draftRunners.getValue();
	return all[String(tabId)] ?? null;
}

export async function setDraft(tabId: number, runner: Runner | null): Promise<void> {
	const all = await draftRunners.getValue();
	const next = {
		...all,
	};

	if (runner) {
		next[String(tabId)] = runner;
	} else {
		delete next[String(tabId)];
	}

	await draftRunners.setValue(next);
}

export const runners = storage.defineItem<Runner[]>("local:runners", {
	fallback: [],
});

export const runStatus = storage.defineItem<Record<string, RunRecord>>("local:runStatus", {
	fallback: {},
});

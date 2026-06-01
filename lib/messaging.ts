import { defineExtensionMessaging } from "@webext-core/messaging";

export interface ExecuteResult {
	ok: boolean;
	error?: string;
}

export interface SelectorState {
	exists: boolean;
	visible: boolean;
}

export interface InspectTarget {
	selector: string;
	name: string;
	condition: string;
}

interface ProtocolMap {
	execute(code: string): ExecuteResult;
	insertCss(css: string): void;
	removeCss(css: string): void;
	inspectTargets(targets: InspectTarget[]): SelectorState[];
	openPopup(): void;
	startPicker(tabId: number): void;
	userScriptsEnabled(): boolean;
}

export const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>();

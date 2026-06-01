import { onMessage } from "@/lib/messaging";
import { setDraft } from "@/lib/storage";

function userScriptsAvailable(): boolean {
	try {
		return Boolean(browser.userScripts);
	} catch {
		return false;
	}
}

export default defineBackground(() => {
	browser.tabs.onRemoved.addListener((tabId) => {
		setDraft(tabId, null).catch(() => {});
	});

	onMessage("userScriptsEnabled", () => userScriptsAvailable());

	onMessage("openPopup", () => {
		browser.action.openPopup().catch(() => {});
	});

	onMessage("insertCss", async ({ data: css, sender }) => {
		const tabId = sender.tab?.id;

		if (tabId == null) {
			return;
		}

		try {
			await browser.scripting.insertCSS({
				target: {
					tabId,
				},
				css,
			});
		} catch {}
	});

	onMessage("removeCss", async ({ data: css, sender }) => {
		const tabId = sender.tab?.id;

		if (tabId == null) {
			return;
		}

		try {
			await browser.scripting.removeCSS({
				target: {
					tabId,
				},
				css,
			});
		} catch {}
	});

	onMessage("execute", async ({ data: code, sender }) => {
		const tabId = sender.tab?.id;

		if (tabId == null) {
			return {
				ok: false,
				error: "No tab",
			};
		}

		if (!userScriptsAvailable()) {
			return {
				ok: false,
				error: "User scripts disabled",
			};
		}

		try {
			const results = await browser.userScripts.execute({
				target: {
					tabId,
				},
				injectImmediately: true,
				world: "USER_SCRIPT",
				js: [
					{
						code,
					},
				],
			});

			const failed = results.find((result) => result.error != null);

			if (failed) {
				return {
					ok: false,
					error: String(failed.error),
				};
			}

			return {
				ok: true,
			};
		} catch (error) {
			return {
				ok: false,
				error: String(error),
			};
		}
	});
});

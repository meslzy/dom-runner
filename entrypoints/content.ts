import { startEngine } from "@/lib/engine";
import { onMessage, sendMessage } from "@/lib/messaging";
import { clearOverlay, showOverlay } from "@/lib/overlay";
import { startPicker } from "@/lib/picker";
import { getDraft, nextVarName, setDraft } from "@/lib/storage";
import { isVisible } from "@/lib/visibility";

export default defineContentScript({
	matches: [
		"<all_urls>",
	],
	main() {
		startEngine();

		onMessage("inspectTargets", ({ data: targets }) => {
			const states = targets.map((target) => {
				let node: Element | null = null;
				try {
					node = document.querySelector(target.selector);
				} catch {
					node = null;
				}

				return {
					exists: node != null,
					visible: node != null && isVisible(node),
				};
			});

			showOverlay(targets);

			return states;
		});

		onMessage("startPicker", ({ data: tabId }) => {
			clearOverlay();

			startPicker(
				async (selected) => {
					const draft = await getDraft(tabId);

					if (!draft) {
						return;
					}

					const seen = new Set(draft.elements.map((el) => el.selector));

					const merged = [
						...draft.elements,
					];

					for (const el of selected) {
						if (!seen.has(el.selector)) {
							seen.add(el.selector);
							merged.push({
								...el,
								name: nextVarName(merged),
							});
						}
					}

					await setDraft(tabId, {
						...draft,
						elements: merged,
					});

					sendMessage("openPopup", undefined).catch(() => {});
				},
				async () => {
					const draft = await getDraft(tabId);

					if (draft && draft.elements.length === 0) {
						await setDraft(tabId, null);
					}
				},
			);
		});
	},
});

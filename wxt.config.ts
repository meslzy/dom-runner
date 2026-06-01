import { defineConfig } from "wxt";

export default defineConfig({
	modules: [
		"@wxt-dev/module-react",
		"@wxt-dev/auto-icons",
	],
	autoIcons: {
		baseIconPath: "assets/icon.svg",
	},
	webExt: {
		disabled: false,
	},
	manifest: {
		name: "DOM Runner",
		description: "Attach JavaScript to DOM element conditions: run it when they're met, clean up when they're not.",
		permissions: [
			"storage",
			"userScripts",
			"scripting",
		],
		host_permissions: [
			"<all_urls>",
		],
	},
});

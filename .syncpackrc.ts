import type { RcFile } from "syncpack";

const rc: RcFile = {
	source: [
		"package.json",
	],
	strict: true,
	indent: "\t",
	formatBugs: true,
	formatRepository: true,
	sortPackages: true,
	sortAz: [
		"keywords",
		"dependencies",
		"devDependencies",
		"peerDependencies",
		"optionalDependencies",
	],
	sortExports: [
		"types",
		"import",
		"require",
		"default",
	],
	sortFirst: [
		"name",
		"version",
		"description",
		"author",
		"license",
		"packageManager",
		"type",
		"sideEffects",
		"main",
		"module",
		"types",
		"files",
		"exports",
		"scripts",
		"dependencies",
		"devDependencies",
		"peerDependencies",
		"optionalDependencies",
		"resolutions",
		"overrides",
		"workspaces",
		"private",
	],
	semverGroups: [
		{
			label: "Pin all external deps (no caret/tilde drift)",
			range: "",
		},
	],
};

export default rc;

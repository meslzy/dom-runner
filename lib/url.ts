export const ALL_SITES = "*://*/*";

function globToRegExp(pattern: string): RegExp {
	const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
	const body = escaped.replace(/\*/g, ".*");

	return new RegExp(`^${body}$`);
}

export function matchesUrl(patterns: string[] | undefined, url: string): boolean {
	if (!patterns || patterns.length === 0) {
		return true;
	}

	return patterns.some((pattern) => globToRegExp(pattern).test(url));
}

export function thisPagePattern(url: string): string {
	return url;
}

export function thisSitePattern(url: string): string {
	try {
		return `${new URL(url).origin}/*`;
	} catch {
		return ALL_SITES;
	}
}

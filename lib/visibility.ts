export function isVisible(el: Element): boolean {
	const rect = el.getBoundingClientRect();

	if (rect.width === 0 || rect.height === 0) {
		return false;
	}

	const viewWidth = window.innerWidth || document.documentElement.clientWidth;
	const viewHeight = window.innerHeight || document.documentElement.clientHeight;

	if (rect.bottom <= 0 || rect.right <= 0 || rect.top >= viewHeight || rect.left >= viewWidth) {
		return false;
	}

	if (el instanceof HTMLElement) {
		const style = getComputedStyle(el);
		if (
			style.display === "none"
			|| style.visibility === "hidden"
			|| style.visibility === "collapse"
			|| Number.parseFloat(style.opacity) === 0
		) {
			return false;
		}
	}

	return true;
}

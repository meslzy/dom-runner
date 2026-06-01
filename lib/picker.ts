import { finder } from "@medv/finder";
import type { RunnerElement } from "@/lib/storage";

interface PickerHandle {
	stop: () => void;
}

let active: PickerHandle | null = null;

const STYLES = `
:host {
	all: initial;
}
.shield {
	position: fixed;
	inset: 0;
	z-index: 2147483646;
	cursor: crosshair;
}
.highlight {
	position: fixed;
	z-index: 2147483645;
	pointer-events: none;
	background: rgba(37, 99, 235, 0.25);
	border: 1px solid rgba(37, 99, 235, 0.9);
	border-radius: 2px;
	display: none;
}
.info {
	position: fixed;
	z-index: 2147483647;
	pointer-events: none;
	display: none;
	max-width: 320px;
	padding: 6px 8px;
	font-family: system-ui, sans-serif;
	font-size: 12px;
	line-height: 1.4;
	color: #fff;
	background: #1a1a1a;
	border-radius: 6px;
	box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
}
.info .tag {
	color: #93c5fd;
	font-weight: 600;
}
.info .role {
	margin-left: 6px;
	padding: 1px 6px;
	font-size: 11px;
	color: #fde68a;
	background: rgba(255, 255, 255, 0.1);
	border-radius: 4px;
}
.info .name {
	color: #e5e5e5;
}
.info .selector {
	margin-top: 2px;
	color: #9ca3af;
	font-family: ui-monospace, monospace;
	font-size: 11px;
	word-break: break-all;
}
.widget {
	position: fixed;
	top: 16px;
	left: 50%;
	transform: translateX(-50%);
	z-index: 2147483647;
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 10px 14px;
	font-family: system-ui, sans-serif;
	font-size: 13px;
	color: #fff;
	background: #1a1a1a;
	border-radius: 8px;
	box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
}
.widget .count {
	font-weight: 600;
}
.widget button {
	font: inherit;
	padding: 5px 12px;
	border: none;
	border-radius: 6px;
	cursor: pointer;
}
.widget .done {
	color: #fff;
	background: #2563eb;
}
.widget .cancel {
	color: #fff;
	background: #444;
}
.highlight.selected {
	background: rgba(34, 197, 94, 0.25);
	border-color: rgba(34, 197, 94, 0.9);
}
.info .added {
	margin-left: 6px;
	padding: 1px 6px;
	font-size: 11px;
	color: #bbf7d0;
	background: rgba(34, 197, 94, 0.25);
	border-radius: 4px;
}
.pulse {
	position: fixed;
	z-index: 2147483646;
	display: flex;
	align-items: center;
	justify-content: center;
	pointer-events: none;
	border: 2px solid rgba(34, 197, 94, 0.9);
	border-radius: 4px;
	animation: dom-runner-pulse 0.5s ease-out forwards;
}
.pulse.remove {
	border-color: rgba(239, 68, 68, 0.9);
}
.pulse .badge {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 30px;
	height: 30px;
	font-size: 18px;
	font-weight: 700;
	color: #fff;
	background: #22c55e;
	border-radius: 50%;
	box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
	animation: dom-runner-badge 0.5s ease-out forwards;
}
.pulse.remove .badge {
	background: #ef4444;
}
.count.bump {
	animation: dom-runner-bump 0.3s ease-out;
}
@keyframes dom-runner-pulse {
	0% {
		transform: scale(1);
		opacity: 0.9;
	}
	100% {
		transform: scale(1.06);
		opacity: 0;
	}
}
@keyframes dom-runner-badge {
	0% {
		transform: scale(0.3);
		opacity: 0;
	}
	45% {
		transform: scale(1.15);
		opacity: 1;
	}
	100% {
		transform: scale(0.9);
		opacity: 0;
	}
}
@keyframes dom-runner-bump {
	0% {
		transform: scale(1);
	}
	50% {
		transform: scale(1.3);
		color: #93c5fd;
	}
	100% {
		transform: scale(1);
	}
}
`;

function implicitRole(el: Element): string {
	const tag = el.tagName.toLowerCase();
	switch (tag) {
		case "a":
			return (el as HTMLAnchorElement).hasAttribute("href") ? "link" : "";
		case "button":
			return "button";
		case "input": {
			const type = (el as HTMLInputElement).type;
			if (type === "button" || type === "submit" || type === "reset") {
				return "button";
			}
			if (type === "checkbox") {
				return "checkbox";
			}
			if (type === "radio") {
				return "radio";
			}
			if (type === "range") {
				return "slider";
			}
			if (type === "search") {
				return "searchbox";
			}
			return "textbox";
		}
		case "select":
			return "combobox";
		case "textarea":
			return "textbox";
		case "img":
			return "img";
		case "nav":
			return "navigation";
		case "main":
			return "main";
		case "header":
			return "banner";
		case "footer":
			return "contentinfo";
		case "h1":
		case "h2":
		case "h3":
		case "h4":
		case "h5":
		case "h6":
			return "heading";
		case "ul":
		case "ol":
			return "list";
		case "li":
			return "listitem";
		default:
			return "";
	}
}

function accessibleName(el: Element): string {
	const label = el.getAttribute("aria-label");
	if (label) {
		return label.trim();
	}

	const labelledby = el.getAttribute("aria-labelledby");
	if (labelledby) {
		const text = labelledby
			.split(/\s+/)
			.map((id) => document.getElementById(id)?.textContent ?? "")
			.join(" ")
			.trim();
		if (text) {
			return text;
		}
	}

	if (el instanceof HTMLImageElement && el.alt) {
		return el.alt.trim();
	}
	if (el instanceof HTMLInputElement && el.placeholder) {
		return el.placeholder.trim();
	}

	const title = el.getAttribute("title");
	if (title) {
		return title.trim();
	}

	return (el.textContent ?? "").trim().replace(/\s+/g, " ");
}

interface Described {
	tag: string;
	role: string;
	name: string;
	selector: string;
}

function describe(el: Element): Described {
	const role = el.getAttribute("role") || implicitRole(el);
	let name = accessibleName(el);
	if (name.length > 60) {
		name = `${name.slice(0, 60)}…`;
	}
	return {
		tag: el.tagName.toLowerCase(),
		role,
		name,
		selector: finder(el),
	};
}

export function startPicker(onDone: (selected: RunnerElement[]) => void, onCancel: () => void): void {
	if (active) {
		active.stop();
	}

	const host = document.createElement("div");
	host.style.all = "initial";
	const root = host.attachShadow({
		mode: "open",
	});

	const style = document.createElement("style");
	style.textContent = STYLES;
	root.append(style);

	const shield = document.createElement("div");
	shield.className = "shield";

	const highlight = document.createElement("div");
	highlight.className = "highlight";

	const info = document.createElement("div");
	info.className = "info";

	const widget = document.createElement("div");
	widget.className = "widget";
	const count = document.createElement("span");
	count.className = "count";
	const doneBtn = document.createElement("button");
	doneBtn.type = "button";
	doneBtn.className = "done";
	doneBtn.textContent = "Done";
	const cancelBtn = document.createElement("button");
	cancelBtn.type = "button";
	cancelBtn.className = "cancel";
	cancelBtn.textContent = "Cancel";
	widget.append(count, doneBtn, cancelBtn);

	root.append(shield, highlight, info, widget);
	document.body.append(host);

	const selected: RunnerElement[] = [];
	let current: Element | null = null;

	const renderCount = () => {
		count.textContent = `${selected.length} selected`;
		count.classList.remove("bump");
		count.getBoundingClientRect();
		count.classList.add("bump");
	};
	count.textContent = "0 selected";

	const elementUnder = (x: number, y: number): Element | null => {
		for (const el of document.elementsFromPoint(x, y)) {
			if (el !== host && !host.contains(el)) {
				return el;
			}
		}
		return null;
	};

	const pulse = (r: DOMRect, remove: boolean) => {
		const ring = document.createElement("div");
		ring.className = remove ? "pulse remove" : "pulse";
		ring.style.top = `${r.top}px`;
		ring.style.left = `${r.left}px`;
		ring.style.width = `${r.width}px`;
		ring.style.height = `${r.height}px`;

		const badge = document.createElement("div");
		badge.className = "badge";
		badge.textContent = remove ? "−" : "✓";
		ring.append(badge);

		root.append(ring);
		setTimeout(() => ring.remove(), 550);
	};

	const renderInfo = (d: Described, r: DOMRect, isSelected: boolean) => {
		info.innerHTML = "";
		const head = document.createElement("div");
		const tag = document.createElement("span");
		tag.className = "tag";
		tag.textContent = d.tag;
		head.append(tag);
		if (d.role) {
			const role = document.createElement("span");
			role.className = "role";
			role.textContent = d.role;
			head.append(role);
		}
		if (isSelected) {
			const added = document.createElement("span");
			added.className = "added";
			added.textContent = "✓ added";
			head.append(added);
		}
		info.append(head);
		if (d.name) {
			const name = document.createElement("div");
			name.className = "name";
			name.textContent = d.name;
			info.append(name);
		}
		const sel = document.createElement("div");
		sel.className = "selector";
		sel.textContent = d.selector;
		info.append(sel);

		info.style.display = "block";
		const ih = info.offsetHeight;
		const iw = info.offsetWidth;
		let top = r.bottom + 4;
		if (top + ih > window.innerHeight) {
			top = Math.max(4, r.top - ih - 4);
		}
		let left = r.left;
		if (left + iw > window.innerWidth) {
			left = Math.max(4, window.innerWidth - iw - 4);
		}
		info.style.top = `${top}px`;
		info.style.left = `${left}px`;
	};

	const positionHighlight = (r: DOMRect, isSelected: boolean) => {
		highlight.style.display = "block";
		highlight.classList.toggle("selected", isSelected);
		highlight.style.top = `${r.top}px`;
		highlight.style.left = `${r.left}px`;
		highlight.style.width = `${r.width}px`;
		highlight.style.height = `${r.height}px`;
	};

	const onMove = (e: MouseEvent) => {
		const el = elementUnder(e.clientX, e.clientY);
		current = el;
		if (el) {
			const r = el.getBoundingClientRect();
			const d = describe(el);
			const isSelected = selected.some((s) => s.selector === d.selector);
			positionHighlight(r, isSelected);
			renderInfo(d, r, isSelected);
		} else {
			highlight.style.display = "none";
			info.style.display = "none";
		}
	};

	const onClick = (e: MouseEvent) => {
		e.preventDefault();
		e.stopPropagation();
		if (!current) {
			return;
		}

		const d = describe(current);
		const r = current.getBoundingClientRect();
		const index = selected.findIndex((s) => s.selector === d.selector);
		const nowSelected = index < 0;

		if (nowSelected) {
			selected.push({
				selector: d.selector,
			});
		} else {
			selected.splice(index, 1);
		}

		pulse(r, !nowSelected);
		positionHighlight(r, nowSelected);
		renderInfo(d, r, nowSelected);
		renderCount();
	};

	const onKey = (e: KeyboardEvent) => {
		if (e.key === "Escape") {
			e.preventDefault();
			stop();
			onCancel();
		}
	};

	const stop = () => {
		shield.removeEventListener("mousemove", onMove);
		shield.removeEventListener("click", onClick);
		window.removeEventListener("keydown", onKey, true);
		host.remove();
		active = null;
	};

	shield.addEventListener("mousemove", onMove);
	shield.addEventListener("click", onClick);
	window.addEventListener("keydown", onKey, true);

	doneBtn.addEventListener("click", () => {
		stop();
		onDone(selected);
	});
	cancelBtn.addEventListener("click", () => {
		stop();
		onCancel();
	});

	active = {
		stop,
	};
}

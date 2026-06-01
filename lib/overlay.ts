import { isVisible } from "@/lib/visibility";

export interface OverlayTarget {
	selector: string;
	name: string;
	condition: string;
}

const STYLES = `
:host {
	all: initial;
}
.box {
	position: fixed;
	z-index: 2147483640;
	pointer-events: none;
	border: 2px solid #22c55e;
	border-radius: 2px;
	box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.15);
	transition: border-color 0.1s;
}
.box.unmet {
	border-color: #ef4444;
}
.label {
	position: absolute;
	left: -2px;
	display: flex;
	gap: 5px;
	align-items: center;
	padding: 1px 6px;
	font-family: system-ui, sans-serif;
	font-size: 11px;
	line-height: 16px;
	white-space: nowrap;
	background: #1a1a1a;
	border-radius: 4px;
}
.label .name {
	font-family: ui-monospace, monospace;
	font-weight: 600;
	color: #93c5fd;
}
.label .cond {
	color: #fde68a;
}
.label .sel {
	overflow: hidden;
	max-width: 220px;
	font-family: ui-monospace, monospace;
	color: #9ca3af;
	text-overflow: ellipsis;
}
`;

interface Box {
	target: OverlayTarget;
	el: HTMLDivElement;
	label: HTMLDivElement;
}

let host: HTMLDivElement | null = null;
let root: ShadowRoot | null = null;
let boxes: Box[] = [];
let frame = 0;
let timeout = 0;

function ensureRoot(): ShadowRoot {
	if (root) {
		return root;
	}

	host = document.createElement("div");
	host.style.all = "initial";
	root = host.attachShadow({
		mode: "open",
	});

	const style = document.createElement("style");
	style.textContent = STYLES;
	root.append(style);
	document.body.append(host);

	return root;
}

function loop(): void {
	frame = requestAnimationFrame(loop);

	for (const box of boxes) {
		let node: Element | null = null;
		try {
			node = document.querySelector(box.target.selector);
		} catch {
			node = null;
		}

		if (!node) {
			box.el.style.display = "none";
			continue;
		}

		const rect = node.getBoundingClientRect();
		const met = box.target.condition === "visible" ? isVisible(node) : true;

		box.el.style.display = "block";
		box.el.classList.toggle("unmet", !met);
		box.el.style.top = `${rect.top}px`;
		box.el.style.left = `${rect.left}px`;
		box.el.style.width = `${rect.width}px`;
		box.el.style.height = `${rect.height}px`;
		box.label.style.top = rect.top < 22 ? "2px" : "-20px";
	}
}

export function clearOverlay(): void {
	if (timeout) {
		clearTimeout(timeout);
		timeout = 0;
	}

	if (frame) {
		cancelAnimationFrame(frame);
		frame = 0;
	}

	boxes = [];

	if (host) {
		host.remove();
		host = null;
		root = null;
	}
}

export function showOverlay(targets: OverlayTarget[]): void {
	if (timeout) {
		clearTimeout(timeout);
	}
	timeout = window.setTimeout(clearOverlay, 2000);

	if (targets.length === 0) {
		clearOverlay();
		return;
	}

	const shadow = ensureRoot();

	for (const box of boxes) {
		box.el.remove();
	}

	boxes = targets.map((target) => {
		const el = document.createElement("div");
		el.className = "box";

		const label = document.createElement("div");
		label.className = "label";

		if (target.name) {
			const name = document.createElement("span");
			name.className = "name";
			name.textContent = target.name;
			label.append(name);
		}

		const cond = document.createElement("span");
		cond.className = "cond";
		cond.textContent = target.condition;
		label.append(cond);

		const sel = document.createElement("span");
		sel.className = "sel";
		sel.textContent = target.selector;
		label.append(sel);

		el.append(label);
		shadow.append(el);

		return {
			target,
			el,
			label,
		};
	});

	if (!frame) {
		loop();
	}
}

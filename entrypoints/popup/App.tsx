import { useCallback, useEffect, useRef, useState } from "react";
import { type InspectTarget, type SelectorState, sendMessage } from "@/lib/messaging";
import {
	type Condition,
	DEFAULT_CODE,
	getDraft,
	type Runner,
	type RunnerElement,
	type RunRecord,
	runners as runnersItem,
	runStatus,
	setDraft,
} from "@/lib/storage";
import { ALL_SITES, thisPagePattern, thisSitePattern } from "@/lib/url";
import "./App.css";
import CodeEditor from "./CodeEditor";

function App() {
	const [editing, setEditing] = useState<Runner | null>(null);
	const [savedRunners, setSavedRunners] = useState<Runner[]>([]);
	const [loaded, setLoaded] = useState(false);
	const [userScripts, setUserScripts] = useState<boolean | null>(null);
	const [status, setStatus] = useState<Record<string, RunRecord>>({});
	const [tabUrl, setTabUrl] = useState<string>("");
	const [tabId, setTabId] = useState<number | null>(null);
	const [urlDraft, setUrlDraft] = useState("");
	const [selectorStates, setSelectorStates] = useState<SelectorState[]>([]);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const checkUserScripts = useCallback(() => {
		sendMessage("userScriptsEnabled")
			.then(setUserScripts)
			.catch(() => setUserScripts(false));
	}, []);

	const openExtensionsPage = () => {
		browser.tabs.create({
			url: `chrome://extensions/?id=${browser.runtime.id}`,
		});
	};

	useEffect(() => {
		checkUserScripts();
	}, [
		checkUserScripts,
	]);

	useEffect(() => {
		runnersItem.getValue().then(setSavedRunners);
		const unwatch = runnersItem.watch((list) => setSavedRunners(list));
		return unwatch;
	}, []);

	useEffect(() => {
		runStatus.getValue().then(setStatus);
		const unwatch = runStatus.watch((next) => setStatus(next));
		return unwatch;
	}, []);

	useEffect(() => {
		browser.tabs
			.query({
				active: true,
				currentWindow: true,
			})
			.then(async ([tab]) => {
				setTabUrl(tab?.url ?? "");
				setTabId(tab?.id ?? null);
				setEditing(tab?.id != null ? await getDraft(tab.id) : null);
				setLoaded(true);
			});
	}, []);

	const targetsKey = JSON.stringify(
		editing?.elements.map((el) => ({
			selector: el.selector,
			name: el.name ?? "",
			condition: el.condition ?? "exists",
		})) ?? [],
	);

	useEffect(() => {
		if (tabId == null) {
			setSelectorStates([]);
			return;
		}

		const targets: InspectTarget[] = JSON.parse(targetsKey);

		const evaluate = () => {
			sendMessage("inspectTargets", targets, tabId)
				.then(setSelectorStates)
				.catch(() => setSelectorStates([]));
		};

		evaluate();

		if (targets.length === 0) {
			return;
		}

		const timer = setInterval(evaluate, 1000);
		return () => clearInterval(timer);
	}, [
		tabId,
		targetsKey,
	]);

	useEffect(() => {
		if (editing && tabId != null) {
			setDraft(tabId, editing);
		}
	}, [
		editing,
		tabId,
	]);

	const update = (patch: Partial<Runner>) =>
		setEditing((cur) =>
			cur
				? {
						...cur,
						...patch,
					}
				: cur,
		);

	const updateElement = (index: number, patch: Partial<RunnerElement>) =>
		update({
			elements:
				editing?.elements.map((el, i) =>
					i === index
						? {
								...el,
								...patch,
							}
						: el,
				) ?? [],
		});

	const removeElement = (index: number) =>
		update({
			elements: editing?.elements.filter((_, i) => i !== index) ?? [],
		});

	const addUrl = (pattern: string) => {
		const trimmed = pattern.trim();
		if (!trimmed) {
			return;
		}

		const current = editing?.urls ?? [];
		if (current.includes(trimmed)) {
			return;
		}

		update({
			urls: [
				...current,
				trimmed,
			],
		});
	};

	const removeUrl = (pattern: string) =>
		update({
			urls: editing?.urls?.filter((u) => u !== pattern) ?? [],
		});

	const handleAddUrlDraft = () => {
		addUrl(urlDraft);
		setUrlDraft("");
	};

	const handleExport = async () => {
		const list = await runnersItem.getValue();
		const blob = new Blob(
			[
				JSON.stringify(list, null, 2),
			],
			{
				type: "application/json",
			},
		);
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = "dom-runner-runners.json";
		a.click();
		URL.revokeObjectURL(url);
	};

	const handleImport = async (file: File) => {
		try {
			const parsed = JSON.parse(await file.text());
			if (!Array.isArray(parsed)) {
				return;
			}

			const imported: Runner[] = parsed
				.filter((r) => r && typeof r === "object" && Array.isArray(r.elements) && typeof r.script === "string")
				.map((r) => ({
					id: crypto.randomUUID(),
					name: typeof r.name === "string" ? r.name : "",
					enabled: r.enabled !== false,
					urls: Array.isArray(r.urls) ? r.urls : undefined,
					elements: r.elements,
					script: r.script,
					css: typeof r.css === "string" ? r.css : undefined,
				}));

			if (imported.length === 0) {
				return;
			}

			const list = await runnersItem.getValue();
			await runnersItem.setValue([
				...list,
				...imported,
			]);
		} catch {}
	};

	const startPickerForTab = async (runner: Runner) => {
		const [tab] = await browser.tabs.query({
			active: true,
			currentWindow: true,
		});
		if (tab?.id != null) {
			await setDraft(tab.id, runner);
			try {
				await sendMessage("startPicker", tab.id, tab.id);
			} catch {}
		}
		window.close();
	};

	const handleAdd = async () => {
		const runner: Runner = {
			id: crypto.randomUUID(),
			name: "",
			enabled: true,
			urls: tabUrl
				? [
						thisSitePattern(tabUrl),
					]
				: [],
			elements: [],
			script: DEFAULT_CODE,
			css: DEFAULT_CODE,
		};
		await startPickerForTab(runner);
	};

	const handlePickMore = async () => {
		if (!editing) {
			return;
		}
		await startPickerForTab(editing);
	};

	const handleSave = async () => {
		if (!editing) {
			return;
		}
		const list = await runnersItem.getValue();
		const exists = list.some((r) => r.id === editing.id);
		const next = exists
			? list.map((r) => (r.id === editing.id ? editing : r))
			: [
					...list,
					editing,
				];
		await runnersItem.setValue(next);
		if (tabId != null) {
			await setDraft(tabId, null);
		}
		setEditing(null);
	};

	const handleDiscard = async () => {
		if (tabId != null) {
			await setDraft(tabId, null);
		}
		setEditing(null);
	};

	const handleDelete = async (id: string) => {
		const list = await runnersItem.getValue();
		await runnersItem.setValue(list.filter((r) => r.id !== id));
	};

	const handleToggle = async (id: string) => {
		const list = await runnersItem.getValue();
		await runnersItem.setValue(
			list.map((r) =>
				r.id === id
					? {
							...r,
							enabled: r.enabled === false,
						}
					: r,
			),
		);
	};

	if (userScripts === null) {
		return null;
	}

	if (!userScripts) {
		return (
			<div className="app">
				<header className="app-header">
					<h1>DOM Runner</h1>
				</header>

				<div className="gate">
					<p className="gate-title">User scripts are disabled</p>
					<ol>
						<li>
							<button
								className="code-link"
								onClick={openExtensionsPage}
								type="button">
								Open extensions page
							</button>
						</li>
						<li>Turn on "Allow user scripts"</li>
					</ol>
					<button
						className="add-button"
						onClick={checkUserScripts}
						type="button">
						Recheck
					</button>
				</div>
			</div>
		);
	}

	if (!loaded) {
		return null;
	}

	if (editing) {
		return (
			<div className="app">
				<header className="app-header">
					<h1>{savedRunners.some((r) => r.id === editing.id) ? "Edit" : "New"} Runner</h1>
				</header>

				<div className="editor-view">
					<input
						className="name-input"
						onChange={(e) =>
							update({
								name: e.target.value,
							})
						}
						placeholder="Runner name"
						type="text"
						value={editing.name ?? ""}
					/>

					{(() => {
						const record = status[editing.id];
						if (!record) {
							return null;
						}

						return (
							<div className={`run-status ${record.state}`}>
								{record.state === "ok" ? "Ran successfully" : record.error}
							</div>
						);
					})()}

					<section>
						<div className="section-head">
							<h2>URLs</h2>
							<div className="url-presets">
								{tabUrl ? (
									<>
										<button
											className="link-button"
											onClick={() => addUrl(thisPagePattern(tabUrl))}
											type="button">
											This page
										</button>
										<button
											className="link-button"
											onClick={() => addUrl(thisSitePattern(tabUrl))}
											type="button">
											This site
										</button>
									</>
								) : null}
								<button
									className="link-button"
									onClick={() => addUrl(ALL_SITES)}
									type="button">
									All sites
								</button>
							</div>
						</div>
						{editing.urls && editing.urls.length > 0 ? (
							<ul className="url-list">
								{editing.urls.map((u) => (
									<li
										className="url-chip"
										key={u}>
										<code>{u}</code>
										<button
											aria-label="Remove URL"
											className="remove-button"
											onClick={() => removeUrl(u)}
											type="button">
											×
										</button>
									</li>
								))}
							</ul>
						) : (
							<p className="empty">Runs on all URLs.</p>
						)}
						<div className="url-add">
							<input
								className="var-input"
								onChange={(e) => setUrlDraft(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										handleAddUrlDraft();
									}
								}}
								placeholder="https://example.com/*"
								spellCheck={false}
								type="text"
								value={urlDraft}
							/>
							<button
								className="link-button"
								onClick={handleAddUrlDraft}
								type="button">
								Add
							</button>
						</div>
					</section>

					<section>
						<div className="section-head">
							<h2>Elements ({editing.elements.length})</h2>
							<button
								className="link-button"
								onClick={handlePickMore}
								type="button">
								Pick more
							</button>
						</div>
						{editing.elements.length === 0 ? (
							<p className="empty">No elements selected.</p>
						) : (
							<ul className="element-list">
								{editing.elements.map((el, index) => {
									const condition = el.condition ?? "exists";
									const state = selectorStates[index];
									const met = state ? (condition === "visible" ? state.visible : state.exists) : null;

									return (
										<li key={index}>
											<div className="element-row">
												<span
													className={`status-dot ${met == null ? "" : met ? "ok" : "error"}`}
													title={met == null ? "Unknown" : met ? "Condition met" : "Condition not met"}
												/>
												<input
													className="var-input"
													onChange={(e) =>
														updateElement(index, {
															name: e.target.value,
														})
													}
													placeholder="var"
													spellCheck={false}
													type="text"
													value={el.name ?? ""}
												/>
												<select
													onChange={(e) =>
														updateElement(index, {
															condition: e.target.value as Condition,
														})
													}
													value={condition}>
													<option value="exists">exists</option>
													<option value="visible">visible</option>
													<option value="none">none</option>
												</select>
												<button
													aria-label="Remove element"
													className="remove-button"
													onClick={() => removeElement(index)}
													type="button">
													×
												</button>
											</div>
											<input
												className="selector-input"
												onChange={(e) =>
													updateElement(index, {
														selector: e.target.value,
													})
												}
												spellCheck={false}
												type="text"
												value={el.selector}
											/>
										</li>
									);
								})}
							</ul>
						)}
					</section>

					<section>
						<h2>Script</h2>
						<CodeEditor
							key={`${editing.id}-js`}
							language="js"
							onChange={(script) =>
								update({
									script,
								})
							}
							value={editing.script}
						/>
					</section>

					<section>
						<h2>CSS</h2>
						<CodeEditor
							key={`${editing.id}-css`}
							language="css"
							onChange={(value) =>
								update({
									css: value,
								})
							}
							value={editing.css ?? ""}
						/>
					</section>

					<div className="actions">
						<button
							className="save"
							onClick={handleSave}
							type="button">
							Save
						</button>
						<button
							className="discard"
							onClick={handleDiscard}
							type="button">
							Discard
						</button>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className="app">
			<header className="app-header">
				<h1>DOM Runner</h1>
				<div className="header-actions">
					<button
						className="link-button"
						onClick={handleExport}
						type="button">
						Export
					</button>
					<button
						className="link-button"
						onClick={() => fileInputRef.current?.click()}
						type="button">
						Import
					</button>
					<input
						accept="application/json"
						hidden
						onChange={(e) => {
							const file = e.target.files?.[0];
							if (file) {
								handleImport(file);
							}
							e.target.value = "";
						}}
						ref={fileInputRef}
						type="file"
					/>
					<button
						className="add-button"
						onClick={handleAdd}
						type="button">
						Add
					</button>
				</div>
			</header>

			<main className="runner-list">
				{savedRunners.length === 0 ? (
					<p className="empty">No runners yet.</p>
				) : (
					<ul className="runners">
						{savedRunners.map((runner) => {
							const record = status[runner.id];

							return (
								<li
									className="runner-row"
									key={runner.id}>
									<input
										aria-label="Enable runner"
										checked={runner.enabled !== false}
										onChange={() => handleToggle(runner.id)}
										type="checkbox"
									/>
									<div className="runner-meta">
										<span className="runner-name">
											{record ? (
												<span
													className={`status-dot ${record.state}`}
													title={record.state === "ok" ? "Ran successfully" : record.error}
												/>
											) : null}
											{runner.name || "Untitled runner"}
										</span>
										<span className="runner-sub">
											{runner.elements.length} element
											{runner.elements.length === 1 ? "" : "s"}
										</span>
									</div>
									<button
										className="link-button"
										onClick={() => setEditing(runner)}
										type="button">
										Edit
									</button>
									<button
										className="link-button danger"
										onClick={() => handleDelete(runner.id)}
										type="button">
										Delete
									</button>
								</li>
							);
						})}
					</ul>
				)}
			</main>
		</div>
	);
}

export default App;

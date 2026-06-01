import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { basicSetup, EditorView } from "codemirror";
import { useEffect, useRef } from "react";

interface Props {
	value: string;
	language: "js" | "css";
	onChange: (value: string) => void;
}

function CodeEditor({ value, language, onChange }: Props) {
	const parentRef = useRef<HTMLDivElement>(null);
	const onChangeRef = useRef(onChange);
	onChangeRef.current = onChange;

	// biome-ignore lint/correctness/useExhaustiveDependencies: ignore
	useEffect(() => {
		if (!parentRef.current) {
			return;
		}

		const view = new EditorView({
			doc: value,
			extensions: [
				basicSetup,
				language === "css" ? css() : javascript(),
				EditorView.updateListener.of((update) => {
					if (update.docChanged) {
						onChangeRef.current(update.state.doc.toString());
					}
				}),
			],
			parent: parentRef.current,
		});

		return () => view.destroy();
	}, [
		language,
	]);

	return (
		<div
			className="editor"
			ref={parentRef}
		/>
	);
}

export default CodeEditor;

"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap, highlightActiveLine, drawSelection, dropCursor } from "@codemirror/view";
import { history, defaultKeymap, historyKeymap, indentWithTab } from "@codemirror/commands";
import { searchKeymap, highlightSelectionMatches, search } from "@codemirror/search";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import {
  syntaxHighlighting,
  HighlightStyle,
  indentOnInput,
  bracketMatching,
} from "@codemirror/language";
import { tags } from "@lezer/highlight";

export interface EditorHandle {
  /** Inserts text at the cursor, replacing any selection. */
  insert: (text: string, options?: { block?: boolean }) => void;
  /** Replaces an exact source range without disturbing the rest of the doc. */
  replaceRange: (from: number, to: number, text: string) => void;
  focus: () => void;
  scrollToRatio: (ratio: number) => void;
}

const highlightStyle = HighlightStyle.define([
  { tag: tags.heading1, class: "tok-heading tok-heading1" },
  { tag: tags.heading2, class: "tok-heading tok-heading2" },
  { tag: tags.heading3, class: "tok-heading tok-heading3" },
  { tag: [tags.heading4, tags.heading5, tags.heading6], class: "tok-heading" },
  { tag: tags.quote, class: "tok-quote" },
  { tag: tags.link, class: "tok-link" },
  { tag: tags.url, class: "tok-url" },
  { tag: tags.monospace, class: "tok-monospace" },
  { tag: tags.emphasis, class: "tok-emphasis" },
  { tag: tags.strong, class: "tok-strong" },
  { tag: [tags.meta, tags.processingInstruction], class: "tok-meta" },
  { tag: tags.list, class: "tok-list" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
]);

export default function Editor({
  value,
  onChange,
  onScrollRatio,
  onCursorLine,
  handleRef,
}: {
  value: string;
  onChange: (value: string) => void;
  onScrollRatio?: (ratio: number) => void;
  onCursorLine?: (line: number) => void;
  handleRef?: React.RefObject<EditorHandle | null>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const changeRef = useRef(onChange);
  const scrollRef = useRef(onScrollRatio);
  const cursorRef = useRef(onCursorLine);
  const applyingExternal = useRef(false);

  // CodeMirror is created once and keeps its own listeners, so the callbacks
  // are held in refs and refreshed after each render rather than rebuilding the
  // editor whenever a parent re-renders.
  useEffect(() => {
    changeRef.current = onChange;
    scrollRef.current = onScrollRatio;
    cursorRef.current = onCursorLine;
  });

  useEffect(() => {
    if (!hostRef.current) return;

    const extensions: Extension[] = [
      history(),
      drawSelection(),
      dropCursor(),
      indentOnInput(),
      bracketMatching(),
      highlightActiveLine(),
      highlightSelectionMatches(),
      search({ top: true }),
      keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
      markdown({ base: markdownLanguage, codeLanguages: languages }),
      syntaxHighlighting(highlightStyle),
      EditorView.lineWrapping,
      EditorView.updateListener.of((update) => {
        if (update.docChanged && !applyingExternal.current) {
          changeRef.current(update.state.doc.toString());
        }
        if (update.selectionSet) {
          const head = update.state.selection.main.head;
          cursorRef.current?.(update.state.doc.lineAt(head).number);
        }
      }),
      EditorView.domEventHandlers({
        scroll(_event, view) {
          const el = view.scrollDOM;
          const max = el.scrollHeight - el.clientHeight;
          scrollRef.current?.(max > 0 ? el.scrollTop / max : 0);
        },
      }),
    ];

    const view = new EditorView({
      state: EditorState.create({ doc: value, extensions }),
      parent: hostRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // The view owns its document after mount; external changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Adopt changes that came from somewhere else (chart GUI, style panels,
  // template load) without resetting the cursor or the undo history.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current === value) return;

    applyingExternal.current = true;
    view.dispatch({
      changes: { from: 0, to: current.length, insert: value },
      selection: {
        anchor: Math.min(view.state.selection.main.anchor, value.length),
      },
    });
    applyingExternal.current = false;
  }, [value]);

  useImperativeHandle(
    handleRef,
    (): EditorHandle => ({
      insert(text, options) {
        const view = viewRef.current;
        if (!view) return;
        const { from, to } = view.state.selection.main;
        let insert = text;
        if (options?.block) {
          const before = view.state.doc.sliceString(Math.max(0, from - 2), from);
          const prefix = from === 0 || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
          insert = `${prefix}${text}\n`;
        }
        view.dispatch({
          changes: { from, to, insert },
          selection: { anchor: from + insert.length },
          scrollIntoView: true,
        });
        view.focus();
      },
      replaceRange(from, to, text) {
        const view = viewRef.current;
        if (!view) return;
        const clampedTo = Math.min(to, view.state.doc.length);
        view.dispatch({
          changes: { from, to: clampedTo, insert: text },
        });
      },
      focus() {
        viewRef.current?.focus();
      },
      scrollToRatio(ratio) {
        const view = viewRef.current;
        if (!view) return;
        const el = view.scrollDOM;
        const max = el.scrollHeight - el.clientHeight;
        el.scrollTop = max * ratio;
      },
    }),
    []
  );

  return <div ref={hostRef} className="h-full overflow-hidden" />;
}

import { useState } from 'react';
import { insertBlock } from '../imageMarkdown';
import { createTable, findTableAt } from '../tableMarkdown';
import { tableFromClipboard } from '../tablePaste';

/**
 * State for the editor's table dialog: opening it (from the toolbar or a paste), writing the result back into
 * the article and restoring the cursor. Spread `dialogProps` onto <TableDialog> while it is not null.
 */
export default function useTableDialog({ contentRef, content, onChange }) {
  const [dialog, setDialog] = useState(null);

  const selection = () => {
    const field = contentRef.current;
    return field
      ? { start: field.selectionStart, end: field.selectionEnd }
      : { start: content.length, end: content.length };
  };

  const restoreCursor = (cursor) => {
    window.requestAnimationFrame(() => {
      const field = contentRef.current;
      if (!field) return;
      field.focus();
      field.setSelectionRange(cursor, cursor);
    });
  };

  /** Toolbar button: edit the table under the cursor, or start a new one. */
  const open = () => {
    const { start, end } = selection();
    const found = findTableAt(content, start);
    setDialog(
      found
        ? { source: { table: found.table }, range: found, editing: true }
        : { source: { table: createTable() }, range: { start, end }, editing: false }
    );
  };

  /** Returns true when the paste held a table and the dialog took it over. */
  const handlePaste = (event) => {
    const pasted = tableFromClipboard(event.clipboardData);
    if (!pasted) return false;
    event.preventDefault();
    const original = selection();
    const inside = findTableAt(content, original.start);
    // A pasted table must not split an existing one.
    const range = inside ? { start: inside.end, end: inside.end } : original;
    setDialog({ source: pasted, range, original, editing: false });
    return true;
  };

  const close = () => setDialog(null);

  const insert = (markdown) => {
    const { start, end } = dialog.range;
    // Replacing a table keeps the surrounding blank lines as they are.
    const result = dialog.editing
      ? { value: content.slice(0, start) + markdown + content.slice(end), cursor: start + markdown.length }
      : insertBlock(content, start, end, markdown);
    onChange(result.value);
    close();
    restoreCursor(result.cursor);
  };

  const pasteAsText = () => {
    const { original, source } = dialog;
    onChange(content.slice(0, original.start) + source.text + content.slice(original.end));
    close();
    restoreCursor(original.start + source.text.length);
  };

  const dialogProps = dialog && {
    source: dialog.source,
    editing: dialog.editing,
    onInsert: insert,
    onPasteAsText: dialog.source.text ? pasteAsText : undefined,
    onClose: close,
  };

  return { open, handlePaste, dialogProps };
}

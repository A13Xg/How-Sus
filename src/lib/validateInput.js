/**
 * validateInput.js — Validates scan input before a scan starts.
 *
 * Shared by the Scan button (InputSection) and the Shift+Enter shortcut (App)
 * so both paths apply the same rules.
 */

/**
 * validateInput — returns an error string, or null if the input is valid.
 * @param {{ type: string, value?: string, file?: File|null }} inputData
 * @returns {string|null}
 */
export function validateInput(inputData) {
  const v = String(inputData?.value ?? '').trim();
  switch (inputData?.type) {
    case 'url':
      if (!v) return 'Please enter a URL.';
      try {
        new URL(v.startsWith('http') ? v : `https://${v}`);
      } catch {
        return 'Please enter a valid URL (e.g. https://example.com/article).';
      }
      return null;
    case 'text':
      if (!v) return 'Please paste some text to analyze.';
      if (v.length < 10) return 'Text is too short — please provide at least 10 characters.';
      return null;
    case 'image':
      return inputData.file ? null : 'Please select or drop an image file.';
    case 'code':
      if (!v) return 'Please paste a code snippet to analyze.';
      if (v.length < 5) return 'Snippet is too short — please provide at least a few characters.';
      return null;
    case 'file':
      return inputData.file ? null : 'Please select or drop a file to inspect.';
    default:
      return null;
  }
}

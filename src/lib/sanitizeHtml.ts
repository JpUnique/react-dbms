import DOMPurify from 'dompurify';

// Previews of uploaded files are converted to HTML in the browser. The file
// contents are untrusted (a spreadsheet or Word link can carry a
// "javascript:" URL), so always pass that HTML through here before rendering.
export const sanitizeHtml = (html: string): string => DOMPurify.sanitize(html);

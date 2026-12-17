/**
 * HELPERS.JS
 * Utility functions for text processing and manipulation
 */

// Converts "First Name" -> "first_name"
function slugify(text) {
    return text.toString().toLowerCase().trim().replace(/\s+/g, '_').replace(/[^\w\-]+/g, '');
}

// Splits "Label Name*" into { label: "Label Name", isReq: true }
function parseLabel(text) {
    let label = text.trim();
    let isReq = false;
    if (label.endsWith('*')) {
        label = label.slice(0, -1);
        isReq = true;
    }
    return { label, isReq };
}

// Handles **bold**, __italic__, ~~strike~~
// Note: Helper text in parentheses should be extracted BEFORE calling this function
function parseInline(text) {
    if (!text) return "";
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/__(.*?)__/g, '<em>$1</em>')
        .replace(/~~(.*?)~~/g, '<del>$1</del>');
}

// Extracts helper text - currently disabled
function extractHelperText(text) {
    return { text: text.trim(), helperText: '' };
}

// Generate unique field name, appending counter if duplicate
function getUniqueName(baseName, context) {
    let uniqueName = baseName;
    if (!context.usedNames[baseName]) {
        context.usedNames[baseName] = 1;
    } else {
        // Name exists, increment counter and append
        const counter = ++context.usedNames[baseName];
        uniqueName = `${baseName}_${counter}`;
    }
    // Remember the most recent field, so "@if above ..." can refer to it
    context.lastField = uniqueName;
    return uniqueName;
}

// Splits "I don't know ~pin" into { label: "I don't know", pin: true }
// A pinned option keeps its place at the end when a group is shuffled
function extractPin(text) {
    const m = text.match(/^(.*?)\s+~pin$/);
    return m ? { label: m[1], pin: true } : { label: text, pin: false };
}

// Escape a value for use inside a double-quoted HTML attribute
function escapeAttr(text) {
    return String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}